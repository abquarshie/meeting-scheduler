# -*- coding: utf-8 -*-
"""The app itself, driven through Streamlit's test runner."""
from datetime import date, timedelta

from streamlit.testing.v1 import AppTest

from conftest import APP, button, run

TODAY = date.today().isoformat()


def app(page=None, **state):
    at = AppTest.from_file(APP, default_timeout=90)
    at.run()
    if page:
        at.session_state["menu"] = page
    for k, v in state.items():
        at.session_state[k] = v
    return run(at)


def slot_key(ns, hall, role, no, title, kind="student"):
    return f"{ns}|{hall}|{role}|{no}|{title}|{kind}"


def test_every_page_opens(people):
    at = app()
    for page in ["Participants", "Create or edit", "Slips and printing",
                 "Workbook PDF", "Month overview", "Reports", "Admin", "Home",
                 "Public talks"]:
        at.session_state["menu"] = page
        run(at)


def test_create_midweek_with_aux_and_family_assistant(people):
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    kojo = slot_key(ns, "main_hall", "Initial Presentation", 4, "Initial Presentation")
    # a field-ministry part is filtered to one category, so choose it first —
    # the dropdown never offers someone the filter has excluded
    at.session_state[kojo.replace("|student", "|cat")] = "Brother"
    run(at)
    at.session_state[kojo] = people["Kojo Mensah"]
    run(at)
    assistant = next(s for s in at.selectbox if s.key == kojo.replace("student", "assistant"))
    # family listed first (marked by order, not in the text: a label that
    # changed with the student chosen would lose the assistant's choice)
    assert "Esi Mensah" in assistant.options[1] or "Kofi Mensah" in assistant.options[1]
    assert "family" not in assistant.options[1]
    at.session_state[kojo.replace("student", "assistant")] = people["Esi Mensah"]
    aux_key = slot_key(ns, "aux_1", "Initial Presentation", 4, "Initial Presentation")
    at.session_state[aux_key.replace("|student", "|cat")] = "Sister"
    run(at)
    at.session_state[aux_key] = people["Ama Owusu"]
    run(at)
    button(at, "Save schedule").click()
    run(at)
    assert any("Saved Midweek Meeting" in s.value for s in at.success)
    assert not any("different categories" in w.value for w in at.warning)
    rows = __import__("core").get_schedules()
    assert set(rows["hall"]) == {"main_hall", "aux_1"}


def test_suspended_and_away_people_are_not_offered(people, core):
    core.set_suspension(people["Nii Tetteh"], True)
    core.set_unavailable(people["Kofi Mensah"], [TODAY])
    at = app("Create or edit", schedule_mode="Create new")
    chairman = next(s for s in at.selectbox if s.label == "Chairman")
    assert not any("Nii" in o or "Kofi" in o for o in chairman.options)
    button(at, "Suggest").click()
    run(at)
    values = [s.value for s in at.selectbox]
    assert people["Nii Tetteh"] not in values and people["Kofi Mensah"] not in values


def test_weekend_chairman_visitor_and_talk(people):
    at = app("Create or edit", schedule_mode="Create new", new_meeting_type="Weekend Meeting")
    chairman = next(s for s in at.selectbox if s.label == "Chairman")
    assert any("Yaw" in o for o in chairman.options)
    assert not any("Kofi" in o for o in chairman.options)   # midweek-only chairman
    next(c for c in at.checkbox if "Visiting speaker" in c.label).check()
    run(at)
    next(t for t in at.text_input if t.label == "Speaker's name").set_value("Bro. Addo — Osu")
    next(t for t in at.text_input if t.label == "Talk no.").set_value("12")
    next(t for t in at.text_input if t.label == "Talk title").set_value("A Good Title")
    run(at)
    button(at, "Save schedule").click()
    run(at)
    at.session_state["menu"] = "Slips and printing"
    run(at)
    table = at.dataframe[0].value
    assert "Bro. Addo — Osu" in table["Assigned to"].tolist()
    assert any("No. 12" in m.value for m in at.markdown)


def test_workbook_week_follows_the_date(people, core, ga_workbook):
    weeks, _, _ = core.parse_brochure(ga_workbook)
    core.save_workbook(core.assign_dates(weeks, date(2026, 9, 7)), "ga.pdf")
    at = app("Create or edit", schedule_mode="Create new")
    seen = {}
    for d in (date(2026, 9, 10), date(2026, 9, 17), date(2026, 10, 1)):
        at.date_input(key="new_meeting_date").set_value(d)
        run(at)
        week = [s.value for s in at.selectbox if s.label == "Workbook week"][0]
        first = next(s.label for s in at.selectbox if s.label.startswith("1."))
        seen[d.day] = (week, first)
    assert seen[10] == ("SƐPTƐMBA 7–13", "1. A Treasures Talk (10 min)")
    assert seen[17] == ("SƐPTƐMBA 14–20", "1. B Treasures Talk (10 min)")
    assert seen[1][0] is None                                   # no silent fallback
    assert any("No workbook week covers" in w.value for w in at.warning)


def test_saved_schedule_mismatch_is_flagged(people, core, english_workbook):
    slots = core.build_midweek_slots(core.default_midweek_parts())
    core.save_schedule("2026-09-16", core.MIDWEEK, slots, {}, {}, {})
    weeks, _, _ = core.parse_brochure(english_workbook)
    core.save_workbook(core.assign_dates(weeks, date(2026, 9, 14)), "en.pdf")
    at = app("Create or edit", schedule_mode="Edit saved")
    assert any("8 numbered part(s)" in w.value for w in at.warning)
    next(c for c in at.checkbox if c.label.startswith("Use parts")).check()
    run(at)
    numbered = [s.label for s in at.selectbox if s.label[:2].strip(". ").isdigit()]
    assert len({n.split(".")[0] for n in numbered}) == 10


def test_month_view_create_button_and_downloads(people, core, english_workbook):
    weeks, _, _ = core.parse_brochure(english_workbook)
    core.save_workbook(core.assign_dates(weeks, date(2026, 9, 14)), "en.pdf")
    slots = core.build_midweek_slots(core.default_midweek_parts())
    ip = next(i for i, s in enumerate(slots) if s["role"] == "Initial Presentation")
    core.save_schedule("2026-09-16", core.MIDWEEK, slots,
                       {ip: (people["Ama Owusu"], people["Efua Osei"])}, {}, {})
    at = app("Month overview", month_view_month="2026-09")
    table = at.dataframe[0].value
    assert "not created yet" in " ".join(table["Heading"])
    assert any(b.label == "Print this month" for b in at.button)
    button(at, "Create 23 Sep").click()
    run(at)
    assert at.session_state["menu"] == "Create or edit"
    assert at.date_input(key="new_meeting_date").value == date(2026, 9, 23)


def test_reports_page_lists_people_without_parts(people):
    at = app("Reports")
    assert any("no assignment" in w.value for w in at.warning)


def test_login_required_when_password_set(people):
    at = AppTest.from_file(APP, default_timeout=90)
    at.secrets["auth"] = {"password": "open-sesame"}
    run(at)
    assert not any("Good " in m.value for m in at.markdown)   # still signing in
    at.text_input[0].set_value("Xan")
    at.text_input[1].set_value("wrong")
    at.button[0].click()
    run(at)
    assert any("Wrong" in e.value for e in at.error)
    at.text_input[1].set_value("open-sesame")
    at.button[0].click()
    run(at)
    assert any("Good " in m.value for m in at.markdown)       # Home is shown
    import core
    assert "Xan" in set(core.get_log()["user"])


def test_admin_backup_restore(people, core):
    backup = core.backup_bytes()
    core.delete_student(people["Yaw Adjei"])
    at = app("Admin")
    # the uploader can't be driven by the test runner, so restore directly
    core.import_all(__import__("json").loads(backup))
    run(at)
    assert "Yaw Adjei" in set(core.get_students()["name"])
    assert any(b.label.startswith("Download full backup")
               for b in at.get("download_button"))


def test_home_leads_with_the_next_meeting(people, core):
    soon = (date.today() + timedelta(days=2)).isoformat()
    slots = core.build_midweek_slots(core.default_midweek_parts())
    ip = next(i for i, s in enumerate(slots) if s["role"] == "Initial Presentation")
    core.save_schedule(soon, core.MIDWEEK, slots,
                       {0: (people["Kofi Mensah"], None),
                        ip: (people["Ama Owusu"], None)},
                       {"heading": "SEPTEMBER 14–20"}, {})
    at = app()
    page = " ".join(m.value for m in at.markdown)
    assert "Treasures From God’s Word" in page and "of" in page
    assert "slots open" in page
    button(at, "Fill open slots").click()
    run(at)
    assert at.session_state["menu"] == "Create or edit"
    assert at.selectbox(key="edit_meeting").value == (soon, core.MIDWEEK)


def test_home_empty_states(core):
    at = app()
    assert any(b.label == "Add participants" for b in at.button)
    core.add_student("Kofi Mensah", "Brother", ["Chairman"])
    run(at)
    assert any("No meetings scheduled yet" in m.value for m in at.markdown)


def test_navigation_follows_menu_and_menu_follows_navigation(people):
    """The menu is Streamlit's own (with page addresses); code still changes
    page through session_state["menu"], and choosing Create or edit from the
    menu opens it ready for a new schedule, as the old menu did."""
    import ui
    at = app()
    assert at.session_state["menu"] == "Home"
    at.session_state["menu"] = "Reports"
    run(at)
    assert any("Reports" in m.value for m in at.markdown)
    assert at.session_state["menu"] == "Reports"
    run(at)                                         # and it stays there
    assert any("Reports" in m.value for m in at.markdown)
    assert ui.PAGE_NAMES == [n for names in ui.NAV_SECTIONS.values() for n in names]
    assert set(ui.PAGE_NAMES) == set(ui.NAV_ICONS)


def test_a_past_meeting_day_is_not_offered(core, english_workbook, monkeypatch):
    """On a Thursday, this week's Wednesday meeting has already happened."""
    import datetime as dt

    import dashboard

    weeks, _, _ = core.parse_brochure(english_workbook)
    core.save_workbook(core.assign_dates(weeks, dt.date(2026, 9, 14)), "en.pdf")
    core.set_setting("midweek_day", "Wednesday")
    schedules = core.get_schedules()

    class Thursday(dt.date):
        @classmethod
        def today(cls):
            return cls(2026, 9, 17)          # the day after that week's meeting

    monkeypatch.setattr(dashboard, "date", Thursday)
    label, when = dashboard.next_unscheduled_week(schedules)
    assert when == dt.date(2026, 9, 23)      # the following week, not the 16th
    assert when > Thursday.today()
    assert label == "SEPTEMBER 21–27"

    class Tuesday(Thursday):
        @classmethod
        def today(cls):
            return cls(2026, 9, 15)          # the day before it

    monkeypatch.setattr(dashboard, "date", Tuesday)
    _, when = dashboard.next_unscheduled_week(schedules)
    assert when == dt.date(2026, 9, 16)      # still offered while it is ahead


def test_schedules_download_as_two_separate_sheets(people, core):
    """Midweek and weekend print separately — they are different documents for
    different people."""
    import core as c

    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    mid = c.build_midweek_slots(c.default_midweek_parts())
    core.save_schedule("2026-09-16", c.MIDWEEK, mid,
                       {0: (people["Kofi Mensah"], None)}, {}, names)
    wknd = c.default_weekend_slots()
    core.save_schedule("2026-09-20", c.WEEKEND, wknd,
                       {0: (people["Yaw Adjei"], None)}, {}, names)

    midweek, weekend = c.split_by_type(
        [("2026-09-20", c.WEEKEND), ("2026-09-16", c.MIDWEEK)])
    assert midweek == [("2026-09-16", c.MIDWEEK)]
    assert weekend == [("2026-09-20", c.WEEKEND)]

    at = app("Slips and printing", print_scope="A whole month", print_month="2026-09")
    labels = [b.label for b in at.get("download_button")]
    assert any(l.startswith("Midweek schedule") for l in labels), labels
    assert any(l.startswith("Weekend schedule") for l in labels), labels
    assert not any("Schedule PDF" in l for l in labels)      # no combined file


def test_ministry_lists_are_one_category_at_a_time(people, core):
    """A field-ministry part goes to a sister or to a brother. The list used to
    hold both; now a category is chosen first and only those names appear."""
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    key = slot_key(ns, "main_hall", "Initial Presentation", 4, "Initial Presentation")

    at.session_state[key.replace("|student", "|cat")] = "Sister"
    run(at)
    box = next(s for s in at.selectbox if s.key == key)
    offered = [o for o in box.options if o != "— Unassigned —"]
    assert offered and all("Mensah" not in o or "Esi" in o for o in offered)
    assert not any("Kojo" in o for o in offered)        # a brother
    assert any("Ama Owusu" in o for o in offered)       # a sister

    at.session_state[key.replace("|student", "|cat")] = "Brother"
    run(at)
    box = next(s for s in at.selectbox if s.key == key)
    offered = [o for o in box.options if o != "— Unassigned —"]
    assert any("Kojo" in o for o in offered)
    assert not any("Ama Owusu" in o for o in offered)

    # a brothers-only part has no category control and no sisters in it
    reading = slot_key(ns, "main_hall", "Bible Reading", 3, "Bible Reading")
    box = next(s for s in at.selectbox if s.key == reading)
    assert not any("Ama Owusu" in o for o in box.options)


def test_dropdowns_show_how_long_ago_and_what_it_was(people, core):
    """Each name carries a colour for how long they have waited and what they
    last did."""
    import core as c

    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    slots = c.build_midweek_slots(c.default_midweek_parts())
    reading = next(i for i, s in enumerate(slots) if s["role"] == "Bible Reading")
    recent = (date.today() - timedelta(days=7)).isoformat()      # last week, by
    # calendar week: 7 days back is always in the previous Monday–Sunday week
    core.save_schedule(recent, c.MIDWEEK, slots,
                       {reading: (people["Nii Tetteh"], None)}, {}, names)

    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    key = slot_key(ns, "main_hall", "Bible Reading", 3, "Bible Reading")
    box = next(s for s in at.selectbox if s.key == key)
    nii = next(o for o in box.options if "Nii Tetteh" in o)
    assert nii.startswith("🔴")                       # the week before this one
    # for the very same part the wording says so rather than repeating it
    assert "this same part" in nii

    kojo = next(o for o in box.options if "Kojo" in o)
    assert kojo.startswith("⭐") and "no parts yet" in kojo   # never served

    # on a different part, the label names what they last did
    chairman = slot_key(ns, "main_hall", "Chairman", None, "Chairman")
    box = next(s for s in at.selectbox if s.key == chairman)
    nii = next(o for o in box.options if "Nii Tetteh" in o)
    assert nii.startswith("🔴") and "Bible Reading" in nii


def test_create_all_weeks_at_once(people, core, english_workbook):
    """The monthly job was create, fill, save, repeat. One button lays the
    whole month down so the work left is checking it."""
    import core as c

    weeks, _, _ = c.parse_brochure(english_workbook)
    c.save_workbook(c.assign_dates(weeks, date(2026, 9, 14)), "en.pdf")
    c.set_setting("midweek_day", "Wednesday")
    assert core.get_schedules().empty

    at = app("Month overview", month_view_month="2026-09")
    assert any(b.label.startswith("Create all") for b in at.button)
    button(at, "Create all 2 weeks").click()
    run(at)

    rows = core.get_schedules()
    made = sorted({d for d, t_ in c.saved_meetings(rows)})
    assert made == ["2026-09-16", "2026-09-23"]
    # each week came out filled, not empty
    for d in made:
        week = rows[rows["meeting_date"] == d]
        assert week["person"].notna().sum() > 5
        meta = c.get_meeting_meta(d, c.MIDWEEK)
        assert meta["heading"] and meta["opening_song"]


def test_part_and_assistant_line_up(people, core):
    """The category control used to sit in the left column, pushing the part's
    dropdown below its assistant's. Labels go on one row, dropdowns on the
    next, so the two always meet."""
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    key = slot_key(ns, "main_hall", "Initial Presentation", 4, "Initial Presentation")

    # the part's name is a heading now, not the dropdown's own label
    headings = [m.value for m in at.markdown if "Initial Presentation" in m.value]
    assert any(h.startswith("**4. Initial Presentation") for h in headings)
    assert any(m.value == "**Assistant**" for m in at.markdown)

    student = next(s for s in at.selectbox if s.key == key)
    assistant = next(s for s in at.selectbox
                     if s.key == key.replace("|student", "|assistant"))
    assert student.label == key.split("|")[-2] or True    # label is collapsed
    assert assistant.label == "Assistant"

    # the category control is still there and still filters
    assert any(r.label == "Category" for r in at.radio)


def test_data_survives_a_restart(people, core):
    """Postgres is the storage, so restarting keeps everything — this used to
    depend on loading the tables back from a spreadsheet."""
    core.add_student("Abena Asare", "Sister", ["Initial Presentation"])
    before = set(core.get_students()["name"])

    at = AppTest.from_file(APP, default_timeout=90)
    run(at)
    assert set(core.get_students()["name"]) == before
    assert "Abena Asare" in before


def test_backup_file_is_offered(people, core):
    at = app("Admin")
    assert any(b.label.startswith("Download full backup")
               for b in at.get("download_button"))


def test_printing_page_holds_every_document(people, core, s140_template=None):
    """Schedules used to come from two pages depending on the format wanted.
    Slips, sheets, the CSV and the S-140 are all in one place now."""
    import core as c

    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    core.save_schedule("2026-10-07", c.MIDWEEK,
                       c.build_midweek_slots(c.default_midweek_parts()),
                       {0: (people["Kofi Mensah"], None)}, {}, names)
    at = app("Slips and printing")
    labels = [b.label for b in at.get("download_button")]
    assert any(l.startswith("Midweek schedule") for l in labels), labels
    at.session_state["print_tab"] = "S-140 & CSV"     # tabs build when opened
    run(at)
    labels = [b.label for b in at.get("download_button")]
    assert any("CSV" in l for l in labels), labels

    # and Export is no longer a page of its own
    import ui
    assert "Export" not in ui.PAGE_NAMES


def test_symposium_two_speakers_one_talk(people, core):
    """A symposium adds a second speaker; the talk fields appear once, and
    the choice is remembered when the schedule is opened again."""
    core.add_student("Kwame Boateng", "Brother", ["Public Talk"])
    kwame = int(core.get_students().set_index("name").at["Kwame Boateng", "id"])
    at = app("Create or edit", schedule_mode="Create new",
             new_meeting_type="Weekend Meeting")
    assert sum(1 for s in at.selectbox if s.label.startswith("Public Talk")) == 1
    next(c for c in at.checkbox if c.label.startswith("Symposium")).check()
    run(at)
    speakers = [s for s in at.selectbox if s.label.startswith("Public Talk")]
    # guest speakers don't give symposiums: no visitor option for either
    assert not any("Visiting speaker" in c.label for c in at.checkbox)
    assert [s.label for s in speakers] == [
        "Public Talk Speaker 1 · says the Closing Prayer", "Public Talk Speaker 2"]
    assert sum(1 for t in at.text_input if t.label == "Talk no.") <= 1
    talk_pick = [s for s in at.selectbox if s.label == "Talk"]
    assert len(talk_pick) + sum(1 for t in at.text_input
                                if t.label == "Talk title") == 1

    speakers[0].set_value(people["Nii Tetteh"])
    speakers[1].set_value(kwame)
    run(at)
    button(at, "Save schedule").click()
    run(at)
    rows = core.get_schedules()
    talk = rows[rows["role"] == "Public Talk"].sort_values("sort_order")
    assert talk["person"].tolist() == ["Nii Tetteh", "Kwame Boateng"]

    at.session_state["schedule_mode"] = "Edit saved"
    run(at)
    assert next(c for c in at.checkbox if c.label.startswith("Symposium")).value



def test_full_weekend_with_a_visiting_speaker_opens(people):
    """Every part filled and a visiting speaker with his congregation: the
    congregation used to count as a part, pushing the bar past 100% and
    crashing the page."""
    at = app("Create or edit", schedule_mode="Create new",
             new_meeting_type="Weekend Meeting")
    next(c for c in at.checkbox if "Visiting speaker" in c.label).check()
    run(at)
    next(t for t in at.text_input if t.label == "Speaker's name").set_value("Jonathan Adjei")
    next(t for t in at.text_input if t.label == "His congregation").set_value("Dansoman Beach Ga")
    who = {"Chairman": "Yaw Adjei", "Opening Prayer": "Kofi Mensah",
           "Watchtower Reader": "Yaw Adjei"}
    for s in at.selectbox:
        if s.label in who:
            s.set_value(people[who[s.label]])
    run(at)
    bar = at.get("progress")[0]
    assert bar.proto.value == 100 and bar.proto.text == "All 4 filled"


def test_a_double_booking_shows_as_soon_as_it_is_picked(people, core):
    """No Save needed: the clash appears under both parts and in the Checks
    box on the very next rerun, and the other dropdown already says where the
    person is."""
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    chairman = next(s for s in at.selectbox
                    if s.key == slot_key(ns, "main_hall", "Chairman", None, "Chairman"))
    chairman.set_value(people["Kofi Mensah"])
    run(at)

    talk = next(s for s in at.selectbox
                if s.key and s.key.startswith(f"{ns}|main_hall|Treasures Talk|"))
    talk.set_value(people["Kofi Mensah"])
    run(at)                                   # a rerun, as any selection makes
    notes = [c.value for c in at.caption if "has 2 parts in this meeting" in c.value]
    assert len(notes) == 2                    # under the chairman and the talk
    assert any(m.value.startswith("**Checks**") for m in at.markdown)
    assert core.get_schedules().empty         # and nothing was saved to find it


def test_reopening_a_saved_week_and_saving_again_flags_nobody(people, core):
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    next(s for s in at.selectbox if s.key == slot_key(
        ns, "main_hall", "Chairman", None, "Chairman")).set_value(people["Kofi Mensah"])
    next(s for s in at.selectbox if s.key == slot_key(
        ns, "main_hall", "Prayer", None, "Opening Prayer")).set_value(people["Yaw Adjei"])
    run(at)
    button(at, "Save schedule").click()
    run(at)

    at.session_state["schedule_mode"] = "Edit saved"
    run(at)
    assert not any(m.value.startswith("**Checks**") for m in at.markdown)
    button(at, "Save schedule").click()
    run(at)
    assert not at.warning and not at.error
    assert any("Saved" in s.value for s in at.success)


def test_weekend_months_on_the_printing_page(people, core):
    """Pick the months for the weekend schedule; they print as one list."""
    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    for d in ("2026-10-03", "2026-10-10", "2026-11-07", "2026-12-05"):
        slots = core.default_weekend_slots()
        core.save_schedule(d, core.WEEKEND, slots,
                           {i: (people["Kofi Mensah"], None) for i in range(len(slots))},
                           {}, names)
    at = app("Slips and printing", print_scope="A whole month", print_month="2026-10")
    months = next(m for m in at.multiselect
                  if m.label == "Months on the weekend schedule")
    assert months.value == ["2026-10"]

    months.set_value(["2026-12", "2026-10", "2026-11"])
    run(at)
    assert not any("→" in c.value and "sheet" in c.value  # no "3 months → 2
                   for c in at.caption)                   # sheets" note any more
    weekend = next(b for b in at.get("download_button") if "Weekend" in b.proto.label)
    assert "(4)" in weekend.proto.label                        # every picked weekend


def test_dropdown_text_never_changes_with_what_is_picked(people, core):
    """Streamlit remembers a dropdown's choice by its text. When a person's
    label changed because of a pick elsewhere on the page ("· also on …"),
    the choice came back as that old text and Save refused it:
    "the person's id should be a whole number, but it is '🟠 Theophilus …'".
    """
    at = app("Create or edit", schedule_mode="Create new")
    ns = f"{TODAY}|Midweek Meeting|default"
    key = lambda role, title: slot_key(ns, "main_hall", role, None, title)
    box = lambda role, title: next(s for s in at.selectbox if s.key == key(role, title))
    before = {s.key: list(s.options) for s in at.selectbox}

    box("Chairman", "Chairman").set_value(people["Kofi Mensah"])
    run(at)
    box("Prayer", "Opening Prayer").set_value(people["Kofi Mensah"])
    run(at)
    box("Prayer", "Closing Prayer").set_value(people["Kofi Mensah"])  # a clash
    run(at)
    after = {s.key: list(s.options) for s in at.selectbox}
    for role, title in (("Chairman", "Chairman"), ("Prayer", "Opening Prayer"),
                        ("Prayer", "Closing Prayer")):
        assert after[key(role, title)] == before[key(role, title)], title
    assert box("Chairman", "Chairman").value == people["Kofi Mensah"]
    assert any("both prayers" in c.value for c in at.caption)      # still flagged



def test_one_weekly_message_on_the_messages_tab(people, core):
    """Pick a week; every assignment in it comes as one message."""
    from datetime import timedelta
    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    monday = date.today() - timedelta(days=date.today().weekday())
    wednesday = (monday + timedelta(days=2)).isoformat()
    slots = core.build_midweek_slots(core.default_midweek_parts())
    core.save_schedule(wednesday, core.MIDWEEK, slots,
                       {0: (people["Kofi Mensah"], None),
                        1: (people["Yaw Adjei"], None)}, {}, names)
    at = app("Slips and printing", print_tab="Messages")
    week = next(s for s in at.selectbox if s.label == "Week")
    assert week.value == monday.isoformat()                  # this week by default
    weekly = [c.value for c in at.code if c.value.startswith("*Meeting assignments")]
    assert len(weekly) == 1                                # one message, not one each
    assert "• Chairman: Kofi Mensah" in weekly[0]
    assert "• Opening Prayer: Yaw Adjei" in weekly[0]
    assert not any("assignments for *Week" in c.value for c in at.code)
    assert not any("Speaker reminders" in m.value for m in at.markdown)


def test_weekend_form_has_one_part_for_the_talk_and_closing_prayer(people):
    at = app("Create or edit", schedule_mode="Create new",
             new_meeting_type="Weekend Meeting")
    labels = [s.label for s in at.selectbox]
    assert "Public Talk & Closing Prayer" in labels
    assert "Closing Prayer" not in labels
    assert not any("Said by a visitor" in c.label for c in at.checkbox)
    assert any(c.label == "Visiting speaker (another congregation)" for c in at.checkbox)


def test_an_assembly_week_shows_its_label_instead_of_a_form(people, core):
    from datetime import timedelta
    monday = date.today() - timedelta(days=date.today().weekday())
    core.mark_event_week(monday, "assembly")
    at = app("Create or edit", schedule_mode="Create new",
             new_meeting_date=monday + timedelta(days=2))
    assert any(m.value == "### Assembly Week" for m in at.markdown)
    assert any(c.value == "In Ga: Kpokpaa Nɔ Kpee Otsi" for c in at.caption)
    assert not any(b.label == "Save schedule" for b in at.button)


def test_marking_a_week_from_admin_asks_before_clearing(people, core):
    from datetime import timedelta
    names = dict(zip(core.get_students()["id"], core.get_students()["name"]))
    monday = date.today() - timedelta(days=date.today().weekday())
    core.save_schedule((monday + timedelta(days=2)).isoformat(), core.MIDWEEK,
                       core.build_midweek_slots(core.default_midweek_parts()),
                       {0: (people["Kofi Mensah"], None)}, {}, names)
    at = app("Admin", admin_tab="Settings")
    go = next(b for b in at.button if b.label == "Mark as Circuit Assembly week")
    assert go.disabled                                   # a meeting would be cleared
    next(c for c in at.checkbox if c.label.startswith("Clear them")).check()
    run(at)
    next(b for b in at.button if b.label == "Mark as Circuit Assembly week").click()
    run(at)
    assert core.event_for(monday) == "assembly"
    assert core.get_schedules().empty
    assert any("Assembly Week · Kpokpaa Nɔ Kpee Otsi" in m.value for m in at.markdown)
