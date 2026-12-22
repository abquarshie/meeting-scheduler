# -*- coding: utf-8 -*-
"""Default part lists for each meeting."""
from constants import ASSISTANT_ROLES, CO_FINAL, CO_TALK, CO_TALK_MINUTES, STUDENT_ROLES, TRANSLATIONS
from utils import make_slot


# =============================================================================
# DEFAULT PART LISTS
# =============================================================================
def default_midweek_parts():
    """The numbered parts only (what a brochure would supply)."""
    return [
        make_slot("Treasures Talk", "Treasures Talk", "Treasures", 1, 10),
        make_slot("Spiritual Gems", "Spiritual Gems", "Treasures", 2, 10),
        make_slot("Bible Reading", "Bible Reading", "Treasures", 3, 4),
        make_slot("Initial Presentation", "Initial Presentation", "Ministry", 4, 3),
        make_slot("Making Disciples", "Making Disciples", "Ministry", 5, 4),
        make_slot("Explaining Your Beliefs", "Explaining Beliefs", "Ministry", 6, 5),
        make_slot("Living Part", "Living Part", "Living", 7, 15),
        make_slot("Congregation Bible Study", "Bible Study Conductor", "Living", 8, 30),
    ]


def build_midweek_slots(parts):
    """Wrap the numbered parts with the fixed roles every week needs."""
    slots = [
        make_slot("Chairman", "Chairman", "Opening"),
        make_slot("Opening Prayer", "Prayer", "Opening"),
    ]
    reader_added = False
    for part in parts:
        # the flags follow the role, so a part stored before its role changed
        # (Mɛni Obaakɛɛ? was once a student part) doesn't keep an assistant
        slot = dict(part)
        if slot.get("role"):
            slot["student_part"] = slot["role"] in STUDENT_ROLES
            slot["needs_assistant"] = slot["role"] in ASSISTANT_ROLES
        slots.append(slot)
        if part["role"] == "Bible Study Conductor":
            slots.append(make_slot("Congregation Bible Study Reader", "Reader", "Living"))
            reader_added = True
    if not reader_added:
        slots.append(make_slot("Congregation Bible Study Reader", "Reader", "Living"))
    slots.append(make_slot("Closing Prayer", "Prayer", "Closing"))
    return slots


def default_weekend_slots():
    """The weekend parts. There is no closing prayer of its own: the public
    talk speaker says it, so choosing him covers both (TALK_AND_PRAYER)."""
    return [
        make_slot("Chairman", "Weekend Chairman", "Weekend"),
        make_slot("Opening Prayer", "Prayer", "Weekend"),
        {**make_slot("Public Talk Speaker", "Public Talk", "Weekend"), "allow_visitor": True},
        make_slot("Watchtower Reader", "Watchtower Reader", "Weekend"),
    ]


# A symposium: one public talk shared by two speakers, both brothers from the
# congregation (guest speakers don't give them). The second speaker is a slot
# of his own, so each is chosen, rotated and reminded like any speaker.
FIRST_SPEAKER = "Public Talk Speaker"
SECOND_SPEAKER = "Public Talk Speaker 2"
# How the talk's part is named wherever it is shown. The speaker also says
# the closing prayer — in a symposium, the first speaker. The stored title
# stays FIRST_SPEAKER, which is how saved schedules find the part.
TALK_AND_PRAYER = "Public Talk & Closing Prayer"


def is_symposium(slots):
    return any(s["title"] == SECOND_SPEAKER for s in slots)


def apply_symposium(slots, on):
    """Add (or remove) the second speaker, right after the first."""
    out = [s for s in slots if s["title"] != SECOND_SPEAKER]
    if not on:
        return out
    for i, s in enumerate(out):
        if s["role"] == "Public Talk":
            second = {**make_slot(SECOND_SPEAKER, "Public Talk", s["section"]),
                      "allow_visitor": False}
            return out[:i + 1] + [second] + out[i + 1:]
    return out



def apply_co_week(slots, weekend, co):
    """The circuit overseer's week. Midweek: his first talk takes the place of
    the Congregation Bible Study and its reader (the auxiliary classroom is
    left to apply_aux). Weekend: his final talk takes the place of the
    Watchtower reader; the study goes on with its conductor. A list that
    already has his talk is left as it is, so a title changed for the week
    stays. co is db.co_visit's record."""
    words = TRANSLATIONS["English"]
    if weekend:
        if any(s["role"] == CO_FINAL for s in slots):
            return slots
        title = co.get("final") or words["co_final"]
        return [make_slot(title, CO_FINAL, s["section"]) if s["role"] == "Watchtower Reader" else s
                for s in slots]
    if any(s["role"] == CO_TALK for s in slots):
        return [s for s in slots if s["role"] not in ("Bible Study Conductor", "Reader")]
    out, placed = [], False
    for s in slots:
        if s["role"] == "Bible Study Conductor" and not placed:
            out.append(make_slot(co.get("first") or words["co_talk"], CO_TALK, s["section"],
                                 s.get("part_no"), CO_TALK_MINUTES))
            placed = True
        elif s["role"] not in ("Bible Study Conductor", "Reader"):
            out.append(s)
    if not placed:          # no study in the list: his talk ends the Living section
        at = max((i for i, s in enumerate(out) if s["section"] == "Living"), default=len(out) - 1) + 1
        numbers = [s["part_no"] for s in out if s.get("part_no")]
        out.insert(at, make_slot(co.get("first") or words["co_talk"], CO_TALK, "Living",
                                 (max(numbers) + 1) if numbers else None, CO_TALK_MINUTES))
    return out
