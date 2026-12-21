use chrono::{DateTime, Duration, TimeZone, Utc};

use crate::domain::{
    build_deterministic_schedule, clamp_widget_position, compute_dnd_state, is_in_busy_meeting,
    should_suppress_alert, AlertTier, BlockType, CalendarSlot, CalendarSlotStatus, Locale,
    MonitorRect, RsvpStatus, SleepGapResolution, ThemeMode, TickOutcome, TimecardPunch,
    TimerAction, TimerEngine, TimerRunState, WorkdaySession, WorkdaySettings, WorkdayStatus,
};

fn utc(h: u32, m: u32, s: u32) -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 5, 11, h, m, s).unwrap()
}

fn slot(
    id: &str,
    title: &str,
    sh: u32,
    sm: u32,
    eh: u32,
    em: u32,
    status: CalendarSlotStatus,
) -> CalendarSlot {
    CalendarSlot {
        id: id.to_string(),
        account_id: "acc-1".to_string(),
        external_id: format!("ext-{id}"),
        title: title.to_string(),
        start_at: utc(sh, sm, 0),
        end_at: utc(eh, em, 0),
        status,
        rsvp_status: RsvpStatus::Accepted,
        hidden_locally: false,
    }
}

#[test]
fn settings_validate_and_target_work_min() {
    // Arrange
    let mut s = WorkdaySettings::default();
    assert!(s.validate().is_ok());

    // Act
    let target = s.target_work_min();
    s.locale = Locale::En;
    s.country_code = "BR".to_string(); // Decoupled from locale!
    s.theme = ThemeMode::Dark;

    // Assert
    assert_eq!(target, 480);
    assert!(s.validate().is_ok());

    s.end_time = "08:00".to_string();
    assert!(s.validate().is_err());

    s.end_time = "18:00".to_string();
    s.lunch_time = "25:00".to_string();
    assert!(s.validate().is_err());
}

#[test]
fn scheduler_shifts_lunch_within_45m_tolerance_without_overlap() {
    // Arrange
    let settings = WorkdaySettings {
        lunch_time: "12:00".to_string(),
        lunch_duration_min: 60,
        lunch_tolerance_min: 45,
        ..WorkdaySettings::default()
    };
    let meeting = slot(
        "m1",
        "Urgent Sync",
        11,
        45,
        12,
        30,
        CalendarSlotStatus::Busy,
    );

    // Act
    let res =
        build_deterministic_schedule("2026-05-11", &settings, std::slice::from_ref(&meeting), &[])
            .expect("schedule builds");

    // Assert
    let lunch = res
        .blocks
        .iter()
        .find(|b| b.block_type == BlockType::Lunch)
        .expect("lunch block placed");
    assert_eq!(lunch.start_at, utc(12, 30, 0));
    assert_eq!(lunch.end_at, utc(13, 30, 0));
    assert!(lunch.start_at >= meeting.end_at || lunch.end_at <= meeting.start_at);
}

#[test]
fn scheduler_ignores_hidden_and_free_slots_and_adds_triage_and_wellness_bundles() {
    // Arrange
    let settings = WorkdaySettings {
        start_time: "09:00".to_string(),
        end_time: "12:00".to_string(),
        coffee_enabled: false,
        snack_enabled: false,
        lunch_duration_min: 0,
        pomodoro_min: 25,
        short_break_min: 5,
        long_break_min: 15,
        cycles_before_long: 4,
        bundle_micro_breaks: true,
        ..WorkdaySettings::default()
    };
    let mut hidden_meeting = slot("m-hidden", "Hidden", 9, 0, 10, 0, CalendarSlotStatus::Busy);
    hidden_meeting.hidden_locally = true;
    let free_slot = slot("m-free", "OOO Note", 10, 0, 11, 0, CalendarSlotStatus::Free);
    // Busy meeting from 10:15 to 11:30 leaves 09:00-10:15 (75m -> 2 pomos + breaks + 15m triage)
    let busy_1 = slot("b1", "Sync A", 10, 15, 10, 50, CalendarSlotStatus::Busy);
    let busy_2 = slot("b2", "Sync B", 10, 50, 11, 30, CalendarSlotStatus::Busy);

    // Act
    let res = build_deterministic_schedule(
        "2026-05-11",
        &settings,
        &[hidden_meeting, free_slot, busy_1, busy_2],
        &[],
    )
    .expect("schedule builds");

    // Assert
    assert!(!res.blocks.iter().any(|b| b.title == "Hidden"));
    assert!(!res.blocks.iter().any(|b| b.title == "OOO Note"));

    let breaks: Vec<_> = res
        .blocks
        .iter()
        .filter(|b| b.block_type == BlockType::ShortBreak || b.block_type == BlockType::LongBreak)
        .collect();
    assert!(breaks.len() >= 2);
    assert_eq!(breaks[0].title, "Break · Water");
    assert_eq!(breaks[1].title, "Break · Water + Stretch");

    assert!(res.blocks.iter().any(|b| b.block_type == BlockType::Triage));
    // Back-to-back busy meetings total 75m (> 60m) -> boundary water hint emitted.
    assert_eq!(res.boundary_hints.len(), 1);
    assert_eq!(res.boundary_hints[0].contiguous_meeting_min, 75);
    assert_eq!(res.boundary_hints[0].at_utc, utc(11, 30, 0));
}

#[test]
fn timecard_math_handles_lunch_overrun_expected_exit_balance_and_overtime_cap() {
    // Arrange
    let settings = WorkdaySettings {
        start_time: "09:00".to_string(),
        end_time: "18:00".to_string(),
        lunch_duration_min: 60,
        max_overtime_min: 90,
        ..WorkdaySettings::default()
    };
    let mut session = WorkdaySession::new_for_date("2026-05-11".to_string(), &settings);

    // Act
    session
        .apply_punch(TimecardPunch::ClockIn, utc(9, 0, 0), &settings)
        .unwrap();
    session
        .apply_punch(TimecardPunch::LunchOut, utc(12, 0, 0), &settings)
        .unwrap();
    // 75m lunch -> +15m overrun
    session
        .apply_punch(TimecardPunch::LunchIn, utc(13, 15, 0), &settings)
        .unwrap();
    // Expected exit should shift from 18:00 to 18:15.
    assert_eq!(session.lunch_actual_min, 75);
    assert_eq!(session.lunch_delta_min, 15);
    assert_eq!(session.expected_exit_at, Some(utc(18, 15, 0)));

    // Clock out at 17:45 -> elapsed 525m - 75m lunch = 450m worked vs 480m target -> -30m deficit
    session
        .apply_punch(TimecardPunch::ClockOut, utc(17, 45, 0), &settings)
        .unwrap();
    assert_eq!(session.status, WorkdayStatus::Ended);
    assert_eq!(session.actual_work_min, 450);
    assert_eq!(session.balance_min, -30);

    // Reopen and clock out at 19:00 -> elapsed 600m - 75m = 525m -> +45m overtime balance
    session
        .apply_punch(TimecardPunch::Reopen, utc(17, 50, 0), &settings)
        .unwrap();
    session
        .apply_punch(TimecardPunch::ClockOut, utc(19, 0, 0), &settings)
        .unwrap();

    let ot_log_1 = session
        .authorize_overtime(
            "ot-1".to_string(),
            60,
            Some("release".to_string()),
            utc(19, 0, 0),
            settings.max_overtime_min,
        )
        .unwrap();
    let exceeds_before = session.overtime_exceeds_cap;
    let _ot_log_2 = session
        .authorize_overtime(
            "ot-2".to_string(),
            45,
            Some("incident".to_string()),
            utc(19, 30, 0),
            settings.max_overtime_min,
        )
        .unwrap();

    // Assert
    assert_eq!(session.actual_work_min, 525);
    assert_eq!(session.balance_min, 45);
    assert_eq!(ot_log_1.minutes_logged, 60);
    assert!(!exceeds_before);
    assert_eq!(session.overtime_authorized_min, 105);
    assert!(session.overtime_exceeds_cap);
}

#[test]
fn sleep_gap_resolution_adjusts_lunch_or_offline_work() {
    // Arrange
    let settings = WorkdaySettings::default();
    let mut s_lunch = WorkdaySession::new_for_date("2026-05-11".to_string(), &settings);
    let mut s_work = WorkdaySession::new_for_date("2026-05-11".to_string(), &settings);

    // Act
    s_lunch.apply_sleep_gap_resolution(SleepGapResolution::LunchOrBreak, 75, &settings);
    s_work.apply_sleep_gap_resolution(SleepGapResolution::OfflineWork, 30, &settings);

    // Assert
    assert_eq!(s_lunch.sleep_gap_min, 75);
    assert_eq!(s_lunch.lunch_actual_min, 75);
    assert_eq!(s_lunch.lunch_delta_min, 15);
    assert_eq!(s_lunch.expected_exit_at, Some(utc(18, 15, 0)));

    assert_eq!(s_work.sleep_gap_min, 30);
    assert_eq!(s_work.actual_work_min, 30);
    assert_eq!(s_work.balance_min, 30 - settings.target_work_min());
}

#[test]
fn timer_monotonic_drift_under_1s_and_detects_sleep_gap_over_10_min() {
    // Arrange
    let settings = WorkdaySettings::default();
    let sched = build_deterministic_schedule("2026-05-11", &settings, &[], &[]).unwrap();
    let first_pomo = sched
        .blocks
        .iter()
        .find(|b| b.block_type == BlockType::Pomodoro)
        .unwrap();
    let mut engine = TimerEngine::new();
    engine.load_block(first_pomo, Some("Break · Water".to_string()));
    let t0 = utc(9, 0, 0);
    engine
        .apply_action(TimerAction::Start, None, 0, t0)
        .unwrap();

    // Act — 60 normal 1-second monotonic ticks -> exactly 60s subtracted (< 1s drift).
    for i in 1..=60u64 {
        let out = engine.tick(i, t0 + Duration::seconds(i as i64));
        assert!(matches!(out, TickOutcome::Ticked(_)));
    }
    let after_normal = engine.snapshot().remaining_sec;

    // Simulate laptop sleep: monotonic advances 2s, wall clock jumps 20 minutes (1200s).
    let woke_at = t0 + Duration::seconds(60 + 1202);
    let gap_outcome = engine.tick(62, woke_at);

    // Assert
    assert_eq!(after_normal, 1500 - 60);
    assert_eq!(engine.state(), TimerRunState::Paused);
    assert_eq!(engine.snapshot().remaining_sec, 1440); // Undistorted by wall-clock sleep!
    match gap_outcome {
        TickOutcome::SleepGapDetected {
            gap_min,
            slept_at_utc,
            woke_at_utc,
        } => {
            assert_eq!(gap_min, 20);
            assert_eq!(slept_at_utc, t0 + Duration::seconds(60));
            assert_eq!(woke_at_utc, woke_at);
        }
        other => panic!("expected SleepGapDetected, got {other:?}"),
    }
}

#[test]
fn timer_snooze_and_completion() {
    // Arrange
    let settings = WorkdaySettings::default();
    let sched = build_deterministic_schedule("2026-05-11", &settings, &[], &[]).unwrap();
    let first_pomo = sched
        .blocks
        .iter()
        .find(|b| b.block_type == BlockType::Pomodoro)
        .unwrap();
    let mut engine = TimerEngine::new();
    engine.load_block(first_pomo, None);
    let t0 = utc(9, 0, 0);

    // Act
    engine
        .apply_action(TimerAction::Start, None, 0, t0)
        .unwrap();
    let snoozed = engine
        .apply_action(TimerAction::Snooze, Some(5), 0, t0)
        .unwrap();
    let outcome = engine.tick(1800, t0 + Duration::seconds(1800));

    // Assert
    assert_eq!(snoozed.remaining_sec, 1800);
    assert!(matches!(outcome, TickOutcome::Completed { .. }));
    assert_eq!(engine.state(), TimerRunState::Idle);
}

#[test]
fn dnd_suppresses_100_percent_of_tier2_and_tier3_during_busy_meetings() {
    // Arrange
    let meeting = slot("m1", "Client Call", 10, 0, 11, 0, CalendarSlotStatus::Busy);
    let in_meeting = is_in_busy_meeting(std::slice::from_ref(&meeting), utc(10, 30, 0));
    let outside_meeting = is_in_busy_meeting(&[meeting], utc(11, 0, 0));

    // Act
    let dnd_busy = compute_dnd_state(false, in_meeting, true);
    let dnd_auto_off = compute_dnd_state(false, in_meeting, false);
    let dnd_manual = compute_dnd_state(true, outside_meeting, true);

    // Assert
    assert!(in_meeting);
    assert!(!outside_meeting);
    assert!(dnd_busy.active);
    assert!(dnd_busy.hide_mini_widget);
    assert!(!should_suppress_alert(AlertTier::Tier1Ambient, &dnd_busy));
    assert!(should_suppress_alert(AlertTier::Tier2Toast, &dnd_busy));
    assert!(should_suppress_alert(AlertTier::Tier3Overlay, &dnd_busy));

    assert!(!dnd_auto_off.active);
    assert!(!should_suppress_alert(AlertTier::Tier2Toast, &dnd_auto_off));

    assert!(dnd_manual.active);
    assert!(should_suppress_alert(AlertTier::Tier2Toast, &dnd_manual));
    assert!(should_suppress_alert(AlertTier::Tier3Overlay, &dnd_manual));
}

#[test]
fn window_bounds_clamps_disconnected_secondary_monitor_onto_primary() {
    // Arrange
    let primary = MonitorRect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
        is_primary: true,
    };
    let secondary = MonitorRect {
        x: 1920,
        y: 0,
        width: 2560,
        height: 1440,
        is_primary: false,
    };

    // Act
    let bounds_connected = clamp_widget_position(2400, 100, 280, 64, &[primary, secondary]);
    let bounds_disconnected = clamp_widget_position(2400, 100, 280, 64, &[primary]);
    let bounds_negative = clamp_widget_position(-500, -200, 280, 64, &[primary]);

    // Assert
    assert_eq!(bounds_connected.x, 2400);
    assert_eq!(bounds_connected.y, 100);

    assert_eq!(bounds_disconnected.x, 1920 - 280);
    assert_eq!(bounds_disconnected.y, 100);

    assert_eq!(bounds_negative.x, 0);
    assert_eq!(bounds_negative.y, 0);
}
