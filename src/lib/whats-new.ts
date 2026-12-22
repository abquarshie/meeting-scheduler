// What's new: shown once on each phone or computer when the app opens after an update (components/WhatsNew.tsx).
// Every pull request that changes something people will notice adds an entry at the TOP of NEWS, with the next id,
// today's date and a few plain sentences. Entries never change id once released.
export type News = { id: number; date: string; title: string; items: string[] };

export const NEWS: News[] = [
  {
    id: 16, date: "2026-12-22", title: "The circuit overseer's visit",
    items: [
      "Under Settings → Assemblies, conventions, the Memorial & the circuit overseer, pick Circuit overseer, then type his name and the titles of his three talks.",
      "That week's meetings go on, changed. Midweek: no auxiliary classroom, and his first talk replaces the Congregation Bible Study and its reader.",
      "Weekend: he gives the public talk, and his final talk replaces the Watchtower reader. The Watchtower Study goes on with its conductor.",
      "His name and talks print on the schedule sheets, the S-140 and the weekly card. You can change them in Edit a week.",
    ],
  },
  {
    id: 15, date: "2026-12-17", title: "Parts a month, and a search box when assigning",
    items: [
      "Every part counts the same, and assisting counts as a part. Prayers don't count.",
      "Elders and ministerial servants get up to 4 parts a month, and everyone else 1. Suggest only goes past that when nobody else is free. You can change both numbers in Settings → Parts a month.",
      "Nobody gets the same part twice in a month, unless nobody else is free.",
      "In Edit a week, each name shows its count for the month, for example \"3 of 4 in June\", and \"full\" once the limit is reached. A warning appears if someone goes over.",
      "Each person list has a search box: open it and type part of a name.",
    ],
  },
  {
    id: 14, date: "2026-12-17", title: "Old data cleared on its own",
    items: [
      "Once a day the app clears what it no longer needs: change-log entries older than six months, meetings older than a year, and away dates and outgoing talks that have passed.",
      "Download a backup (Settings → Forms & backup) if you want a copy of older meetings.",
    ],
  },
  {
    id: 13, date: "2026-12-17", title: "The Memorial (Kaimɔ Otsi)",
    items: [
      "Under Settings → Assemblies, conventions & the Memorial, mark the Memorial by its date.",
      "On a weekday, that week has no midweek meeting and shows Kaimɔ Otsi. On a weekend, the public talk becomes Kaimɔ Wiemɔ and the Watchtower Study goes on.",
    ],
  },
  {
    id: 12, date: "2026-12-17", title: "Local Needs for elders, and only meeting days to pick",
    items: [
      "Local Needs (Asafoŋ Hiamɔ Nii) is now a part of its own and goes only to elders. Mark them as Elder on People; there's nothing else to tick.",
      "Edit a week lists only your meeting days (Settings), so you pick a Wednesday or a Sunday from the list. \"Another day…\" is there for a meeting that moves.",
    ],
  },
  {
    id: 11, date: "2026-12-17", title: "Partners in the calendar",
    items: [
      "In the calendar link, a student's part now shows their assistant in the title, e.g. \"Making Disciples, with Esi Mensah\", as the assistant's already showed the student.",
    ],
  },
  {
    id: 10, date: "2026-12-17", title: "One part a week, prayers apart, and Mɛni Obaakɛɛ?",
    items: [
      "Suggest keeps each brother to one part a week, midweek and weekend together, unless nobody else is free.",
      "Prayers no longer count for that rule: a brother with a part can still pray, and a prayer doesn't keep him from a part.",
      "Prayers go to brothers with nothing else in that meeting first, and the opening and closing prayers always go to two different brothers.",
      "\"Mɛni Obaakɛɛ?\" in Apply Yourself to the Field Ministry is now its own part: tick \"What Would You Say\" on People for the elders and ministerial servants who can take it. It has no assistant and is held in both halls. Weeks without it are unchanged.",
    ],
  },
  {
    id: 9, date: "2026-12-14", title: "Print and Send, and parts by elders, servants, brothers and sisters",
    items: [
      "Print and Send are separate items in the menu again. Print has the slips, sheets, S-140 and CSV. Send has the WhatsApp reminders, calendar links and the weekly card.",
      "Summary opens on one month and groups everyone into elders, ministerial servants, brothers and sisters, with how many parts each person and each group has.",
      "On People, a brother can be marked as an elder or a ministerial servant.",
      "Removed repeats: the meeting table on Print (Month shows it), the one-person month card (Send's reminders cover a month), and marking assemblies from the Month page (it's in Settings).",
    ],
  },
  {
    id: 8, date: "2026-12-14", title: "Fairer parts, fewer pages, names at a glance",
    items: [
      "Suggest now weighs parts: a talk or leading counts 3, a reading or student part 2, a prayer or assisting 1. Whoever has done the least in two months goes first.",
      "Students take turns through Initial Presentation, Making Disciples, Explaining Beliefs and Talk, so nobody gets the same kind every time. Children are left out of this.",
      "New students get the easier parts first. On People, \"Don't pair with\" keeps two people from being put together.",
      "Print and Reminders are one Send & print page: pick a week or month, then Remind, Print or Share.",
      "Settings opens on your congregation's details, with rarely needed options folded away.",
      "The Month page shows each week as a card with every part and who has it, assistants included.",
    ],
  },
  {
    id: 7, date: "2026-12-08", title: "Simpler Home and Edit a week",
    items: [
      "Home shows the next meeting in a smaller card, then one short list: what needs doing and the next few meetings.",
      "Edit a week has no more Create new or Edit saved. Pick Midweek or Weekend, then the week with the arrows. A saved week opens for editing, and a new one starts empty.",
      "Suggest is now in the bottom bar next to Save, along with a count of any problems. Each problem shows under its part.",
      "The workbook box only opens when something needs a look. The auxiliary classroom is under Meeting details.",
    ],
  },
  {
    id: 6, date: "2026-12-08", title: "Fairer suggestions, and a dark mode switch",
    items: [
      "Suggest now gives parts to whoever has had the fewest in the last two months.",
      "It avoids giving anyone parts two weeks running, or a midweek and a weekend part in the same week, unless nobody else is free.",
      "Assistants take turns too, and the same student and assistant aren't paired again and again.",
      "On People you can set the most parts a month for someone. Suggest keeps to it, and the schedule warns if it's passed.",
      "Each suggestion now says why that person was chosen.",
      "A sun and moon button at the top switches between light and dark. Each phone or computer remembers its own choice.",
    ],
  },
  {
    id: 5, date: "2026-12-08", title: "A simpler, Mac-style app",
    items: [
      "The menu is down to five: Schedule, People, Send & print, Public talks and Settings. Tap the app name to go Home.",
      "Pages that belong together are one tap apart along the top: Month, Edit a week and Workbook; People and Summary; Print and Reminders.",
      "Public talks has three tabs instead of five: Letters, Speakers and Talks.",
      "The app now looks like a Mac app and follows your light or dark setting. On a Mac, open it in Safari and choose File, then Add to Dock, to give it its own window.",
    ],
  },
  {
    id: 4, date: "2026-12-08", title: "Living as Christians: extra parts and times",
    items: [
      "On Edit a week, \"Add a part\" puts a Living part on one week's schedule, even if it isn't in the workbook.",
      "Each Living part, the Congregation Bible Study included, has a minutes box, so its time can change for that week.",
      "The schedule sheet and the S-140 print the added parts and the times you set.",
    ],
  },
  {
    id: 3, date: "2026-11-09", title: "Weekend schedule columns",
    items: ["The weekend schedule now reads: date, speaker, talk title, chairman, opening prayer, reader."],
  },
  {
    id: 2, date: "2026-11-06", title: "What's new",
    items: ["This card tells you about updates the first time you open the app after a change."],
  },
  {
    id: 1, date: "2026-11-05", title: "Reminders and calendars",
    items: [
      "Send each participant a WhatsApp reminder of their part.",
      "Each participant can subscribe to their own calendar of assignments, with an iPhone link too.",
      "Calendar events show the Kingdom Hall and each part's theme.",
      "Assembly and convention weeks show on the midweek sheet and S-140.",
    ],
  },
];
