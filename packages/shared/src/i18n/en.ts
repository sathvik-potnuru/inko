/**
 * Every sentence the app shows. English is the master copy: other languages
 * must have the same keys, the same {placeholders} and both plural forms.
 * Exercise names stay in English, because that is what people say at the gym.
 */
export const en = {
  // Tabs and Today
  today: "Today",
  calendar: "Calendar",
  goals: "Goals",
  hi: "Hi, {name}",
  streak: { one: "{n}-day streak", other: "{n}-day streak" },
  trained: "trained",
  not_trained: "not trained",
  this_week: "This week",
  sets_done: "{done} of {target} sets",
  days_done: "{done} of {target} days",
  no_sets_title: "No sets yet today",
  no_sets_text: "Finish your first set, then tap Add set. That starts today's workout.",
  undo: "Undo",
  undone: "Undone.",
  repeat: "Repeat",
  repeated: "{exercise}, {set}. Again!",
  add_set: "Add set",

  // One set
  kg: "{n} kg",
  reps_only: { one: "{n} rep", other: "{n} reps" },
  done_set: "Done",
  plus_set: "+ Set",
  add_exercise_set: "Add {exercise} set",
  set_number: "Set {n}",
  edit: "Edit",
  edit_set: "Edit set {n}, {set}",

  // Calendar
  start_streak: "Start a streak",
  previous_month: "Previous month",
  next_month: "Next month",
  days_this_month: { one: "{n} day trained this month", other: "{n} days trained this month" },
  no_sets_day: "No sets on this day.",
  add_to_day: "Add a set to this day",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  weekdays: ["M", "T", "W", "T", "F", "S", "S"],

  // Goals
  days_a_week: "Days a week",
  week_goal_set: { one: "Goal set. {n} day a week.", other: "Goal set. {n} days a week." },
  for_today: "For today",
  remove: "Remove",
  goal_removed: "Goal removed.",
  goal_hint: "Pick an exercise and how many sets you want to finish today.",
  add_goal: "Add a goal for today",
  sets_today: "Sets today",
  set_goal: "Set goal",
  day_goal_set: { one: "Goal set. {exercise}, {n} set.", other: "Goal set. {exercise}, {n} sets." },
  appearance: "Appearance",
  light: "Light",
  dark: "Dark",
  auto: "Auto",
  auto_hint: "Auto follows your phone's setting.",
  language: "Language",
  beta: "Beta",
  beta_note: "This language is in Beta. A speaker hasn't checked it yet, so some words may sound odd.",
  delete_data: "Delete my data",
  delete_question: "Delete every set and goal on this device? This can't be undone.",
  keep: "Keep it",
  delete: "Delete",

  // Adding and changing sets
  which_exercise: "Which exercise?",
  search: "Search exercises",
  search_hint: "Search, such as bench or legs",
  no_exercise: "No exercise by that name. Try a shorter word.",
  last_time: "Last time: {set}",
  weight: "Weight",
  reps: "Reps",
  sets: "Sets",
  less: "Less {label}",
  more: "More {label}",
  bad_sets: "Sets must be 1 to {max}.",
  bad_reps: "Reps must be 1 to {max}.",
  bad_weight: "Weight must be 0 to {max} kg.",
  empty_hint: "Leave weight or reps empty if you don't know them.",
  save: "Save",
  save_changes: "Save changes",
  saved: "{exercise}, {set}. Saved.",
  saved_many: "{exercise}, {n} sets, {set}. Saved.",
  updated: "{exercise} updated.",
  change_exercise: "Change exercise",
  delete_set: "Delete set",
  set_deleted: "{exercise} set deleted.",
  cancel: "Cancel",
  close: "Close",

  // First visit
  hello: "Namaste! Main Inko.",
  pitch: "I keep count of your sets, so you can keep lifting.",
  ask_name: "What should I call you?",
  your_name: "Your name",
  ask_days: "How many days a week will you train?",
  start: "Start",
  privacy: "Your log stays on this device. There's no sign-up.",

  // Problems
  nothing_to_undo: "Nothing to undo.",
  nothing_to_fix: "No set to fix today.",
  nothing_to_repeat: "Log a set first, then repeat it.",
  lower_total: "You've already logged more than that.",
  save_failed: "Couldn't save on this device. Free up some space.",
  load_failed: "Inko couldn't read your saved log. Nothing was changed. Close the app and open it again.",

  // Muscle groups
  chest: "Chest",
  back: "Back",
  legs: "Legs",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
};

export interface Plural {
  one: string;
  other: string;
}

type English = typeof en;
export type Strings = {
  [K in keyof English]: English[K] extends string ? string : English[K] extends string[] ? string[] : Plural;
};
