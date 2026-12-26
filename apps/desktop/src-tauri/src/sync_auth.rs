//! Cashier session used by background sync. The register stores it in `register_session`.

use base64::engine::general_purpose::{URL_SAFE, URL_SAFE_NO_PAD};
use base64::Engine;
use crate::db::Db;
use crate::sync::DesktopConfig;

/// Refresh this many seconds before `exp`, and also while the renewal grace still accepts the token.
const REFRESH_WITHIN_SECS: i64 = 5 * 60;

#[derive(Debug, Clone)]
pub struct PreparedAuth {
    #[allow(dead_code)]
    pub session: bool,
    pub token: Option<String>,
}

/// Reload the unlocked cashier, renew a near-expiry token, and return a token that is safe to send.
pub fn prepare(db: &Db, config: &DesktopConfig) -> Result<PreparedAuth, String> {
    let Some((user, mode, unlocked_at, token)) = db.load_register_session()? else {
        return Ok(PreparedAuth {
            session: false,
            token: None,
        });
    };
    let Some(token) = token else {
        return Ok(PreparedAuth {
            session: true,
            token: None,
        });
    };
    let now = crate::auth::now_secs();
    let exp = jwt_exp(&token);
    let still_valid = exp.map(|value| value > now).unwrap_or(true);
    let should_refresh = exp.map(|value| value <= now + REFRESH_WITHIN_SECS).unwrap_or(false);
    if should_refresh {
        match crate::auth::refresh_access_token(config, &token) {
            Ok(Some(fresh)) => {
                db.save_register_session(&user, &mode, unlocked_at, Some(&fresh))?;
                return Ok(PreparedAuth {
                    session: true,
                    token: Some(fresh),
                });
            }
            Ok(None) | Err(_) => {
                if still_valid {
                    return Ok(PreparedAuth {
                        session: true,
                        token: Some(token),
                    });
                }
                return Ok(PreparedAuth {
                    session: true,
                    token: None,
                });
            }
        }
    }
    Ok(PreparedAuth {
        session: true,
        token: Some(token),
    })
}

pub fn jwt_exp(token: &str) -> Option<i64> {
    let payload = token.split('.').nth(1)?;
    let decoded = URL_SAFE_NO_PAD
        .decode(payload)
        .or_else(|_| URL_SAFE.decode(payload))
        .ok()?;
    let value: serde_json::Value = serde_json::from_slice(&decoded).ok()?;
    value.get("exp")?.as_i64()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::CashierProfile;
    use crate::db::Db;
    use base64::engine::general_purpose::URL_SAFE_NO_PAD;
    use base64::Engine;

    fn cashier() -> CashierProfile {
        CashierProfile {
            id: "user-1".into(),
            username: "cashier".into(),
            full_name: "Cashier".into(),
            store_id: Some("store-1".into()),
            role_name: "Cashier".into(),
            permissions: vec!["pos:access".into()],
            max_discount_bps: None,
            addon_modules: Vec::new(),
            addon_synced_at: 0,
            avatar_url: None,
        }
    }

    fn token_with_exp(exp: i64) -> String {
        let payload = URL_SAFE_NO_PAD.encode(format!(r#"{{"exp":{exp}}}"#));
        format!("aaa.{payload}.sig")
    }

    fn test_config(base: &str) -> DesktopConfig {
        DesktopConfig {
            api_base_url: base.into(),
            api_key: "device-key".into(),
            device_id: "till-a".into(),
            store_id: "store-1".into(),
            tenant_domain: String::new(),
            tenant_slug: String::new(),
        }
    }

    #[test]
    fn prepare_reads_the_register_session_token() {
        let path = std::env::temp_dir().join(format!("sync-auth-{}.sqlite", crate::api_cache::new_id()));
        let db = Db::open(&path).unwrap();
        let exp = crate::auth::now_secs() + 20 * 60;
        let token = token_with_exp(exp);
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), Some(&token))
            .unwrap();
        let prepared = prepare(&db, &test_config("http://127.0.0.1:9")).unwrap();
        assert!(prepared.session);
        assert_eq!(prepared.token.as_deref(), Some(token.as_str()));
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn an_expired_token_is_not_returned_when_refresh_cannot_run() {
        let path = std::env::temp_dir().join(format!("sync-auth-exp-{}.sqlite", crate::api_cache::new_id()));
        let db = Db::open(&path).unwrap();
        let token = token_with_exp(crate::auth::now_secs() - 10);
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), Some(&token))
            .unwrap();
        let prepared = prepare(&db, &test_config("http://127.0.0.1:9")).unwrap();
        assert!(prepared.session);
        assert!(prepared.token.is_none());
        let stored = db.load_register_session().unwrap().unwrap().3;
        assert_eq!(stored.as_deref(), Some(token.as_str()));
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn refresh_replaces_a_near_expiry_token() {
        use std::io::Write;
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let fresh = token_with_exp(crate::auth::now_secs() + 30 * 60);
        let body = format!(
            r#"{{"access_token":"{fresh}","scope":"pos","user":{{"id":"user-1","username":"cashier","full_name":"Cashier","store_id":"store-1","role":{{"name":"Cashier","max_discount_bps":0}},"permissions":["pos:access"]}}}}"#
        );
        let server = std::thread::spawn(move || {
            let Ok((mut stream, _)) = listener.accept() else {
                return;
            };
            let mut buf = [0u8; 2048];
            let _ = std::io::Read::read(&mut stream, &mut buf);
            let response = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = stream.write_all(response.as_bytes());
        });
        let path = std::env::temp_dir().join(format!("sync-auth-refresh-{}.sqlite", crate::api_cache::new_id()));
        let db = Db::open(&path).unwrap();
        let stale = token_with_exp(crate::auth::now_secs() + 30);
        db.save_register_session(&cashier(), "online", crate::auth::now_secs(), Some(&stale))
            .unwrap();
        let prepared = prepare(&db, &test_config(&format!("http://{addr}"))).unwrap();
        let _ = server.join();
        assert_eq!(prepared.token.as_deref(), Some(fresh.as_str()));
        let stored = db.load_register_session().unwrap().unwrap().3;
        assert_eq!(stored.as_deref(), Some(fresh.as_str()));
        let _ = std::fs::remove_file(path);
    }
}
