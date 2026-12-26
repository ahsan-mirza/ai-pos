//! Shared retry timing and error classes for the register sync queue.

pub const ATTENTION_AFTER: i64 = 8;

const DELAYS_SECS: [u64; 6] = [5, 15, 45, 120, 300, 900];

/// Delay after `attempts` failures, before jitter. Attempt 1 waits about 5 seconds.
pub fn base_delay_secs(attempts: i64) -> u64 {
    if attempts <= 0 {
        return 0;
    }
    let index = (attempts as usize - 1).min(DELAYS_SECS.len() - 1);
    DELAYS_SECS[index]
}

/// Same delay every time for one row and attempt, spread about 20% either side.
pub fn jittered_delay_secs(attempts: i64, seed: &str) -> u64 {
    let base = base_delay_secs(attempts);
    if base == 0 {
        return 0;
    }
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in seed.as_bytes().iter().copied().chain(attempts.to_le_bytes()) {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    let low = base.saturating_sub(base * 20 / 100);
    let span = base * 40 / 100;
    low + if span == 0 { 0 } else { hash % (span + 1) }
}

pub fn due(attempts: i64, last_attempt_at: Option<&str>, seed: &str, now_secs: u64, force: bool) -> bool {
    if force || attempts <= 0 {
        return true;
    }
    let Some(stamp) = last_attempt_at.and_then(parse_stamp) else {
        return true;
    };
    now_secs >= stamp.saturating_add(jittered_delay_secs(attempts, seed))
}

#[cfg_attr(not(test), allow(dead_code))]
pub fn exhausted(attempts: i64) -> bool {
    attempts >= ATTENTION_AFTER
}

/// 400, 413, and 422 will not succeed by sending the same payload again.
pub fn permanent_status(http_status: u16) -> bool {
    matches!(http_status, 400 | 413 | 422)
}

pub fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_secs())
        .unwrap_or(0)
}

fn parse_stamp(value: &str) -> Option<u64> {
    let digits: String = value.chars().filter(|ch| ch.is_ascii_digit()).collect();
    if digits.len() < 14 {
        return None;
    }
    let year: i64 = digits[0..4].parse().ok()?;
    let month: i64 = digits[4..6].parse().ok()?;
    let day: i64 = digits[6..8].parse().ok()?;
    let hour: i64 = digits[8..10].parse().ok()?;
    let minute: i64 = digits[10..12].parse().ok()?;
    let second: i64 = digits[12..14].parse().ok()?;
    let days = days_from_civil(year, month, day);
    Some((days * 86_400 + hour * 3600 + minute * 60 + second) as u64)
}

fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = (year - era * 400) as u64;
    let mp = if month > 2 { month - 3 } else { month + 9 } as u64;
    let doy = (153 * mp + 2) / 5 + day as u64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe as i64 - 719_468
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn delays_follow_the_retry_schedule_and_stay_inside_the_jitter_band() {
        assert_eq!(base_delay_secs(1), 5);
        assert_eq!(base_delay_secs(2), 15);
        assert_eq!(base_delay_secs(3), 45);
        assert_eq!(base_delay_secs(4), 120);
        assert_eq!(base_delay_secs(5), 300);
        assert_eq!(base_delay_secs(6), 900);
        assert_eq!(base_delay_secs(9), 900);
        for attempts in 1..=8 {
            let base = base_delay_secs(attempts);
            let delayed = jittered_delay_secs(attempts, "batch-1");
            assert!(delayed >= base - base * 20 / 100);
            assert!(delayed <= base + base * 20 / 100);
            assert_eq!(delayed, jittered_delay_secs(attempts, "batch-1"));
        }
    }

    #[test]
    fn a_fresh_failure_waits_and_a_forced_retry_does_not() {
        let now = parse_stamp("2026-12-26T12:00:00Z").unwrap();
        assert!(!due(1, Some("2026-12-26T12:00:00Z"), "batch-1", now + 1, false));
        assert!(due(1, Some("2026-12-26T12:00:00Z"), "batch-1", now + 1, true));
        assert!(due(1, Some("2026-12-26T12:00:00Z"), "batch-1", now + 10, false));
        assert!(exhausted(8));
        assert!(!exhausted(7));
        assert!(permanent_status(422));
        assert!(!permanent_status(500));
    }
}
