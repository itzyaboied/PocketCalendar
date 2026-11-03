---
name: Pocket Calendar
description: A familiar blue-and-white calendar for quick planning in a Chrome toolbar popup.
colors:
  ink: "#172744"
  muted: "#53627c"
  line: "#dbe2ee"
  blue: "#284cc2"
  tint: "#edf2fc"
  paper: "#fff"
  blue-hover: "#1e3fa7"
  outside-date: "#69768d"
  panel-line: "#d0daed"
  label: "#435471"
  field-line: "#becbe0"
  placeholder: "#63718a"
  event-action-line: "#bdcae3"
  status: "#254b32"
  text-selection: "#cbd8ff"
  scrollbar: "#aebcd5"
  transparent: "transparent"
typography:
  body:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "13px"
    lineHeight: 1.45
  brand:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "20px"
    fontWeight: 650
    letterSpacing: "-0.5px"
  month:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.65px"
  section:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.4px"
  day-editor-title:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.4px"
  form-title:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 650
  date:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  label:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  supporting:
    fontFamily: "Segoe UI, sans-serif"
    fontSize: "12px"
    lineHeight: 1.55
rounded:
  field: "5px"
  button: "6px"
  day: "8px"
  icon: "9px"
  panel: "12px"
  dot: "50%"
spacing:
  compact: "4px"
  paired: "8px"
  control: "12px"
  panel: "16px"
  outer-top: "20px"
  outer-inline: "24px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "7px 12px"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "7px 12px"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "7px 9px"
  day-selected:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.day}"
    height: "40px"
  editor:
    backgroundColor: "{colors.tint}"
    rounded: "{rounded.panel}"
    padding: "16px"
    width: "270px"
---

# Design System: Pocket Calendar

## Overview

**Creative North Star: "Campus wayfinding"**

Clear blue signals on white make the calendar quick to read and operate. The familiar month grid is the primary working surface; a pale-blue editor keeps the selected day's events and form together. This is an operate-mode utility inside Chrome, with restrained density and ordinary calendar conventions.

**Key Characteristics:**
- Blue for action, selection, and current-location cues.
- White calendar surface beside a pale-blue day editor.
- System typography, visible labels, modest rounding, and flat surfaces.

The direction excludes decorative slogans and eyebrow labels. The current header still contains a short subtitle; its presence is an implementation fact, not a reusable requirement.

## Colors

### Primary

Campus blue (`blue`) marks primary buttons, the selected date, the active navigation underline, event dots, focus outlines, and the calendar icon. `blue-hover` darkens primary buttons on hover. The pale `tint` groups the day editor and supplies ordinary control hover feedback.

### Neutral

`paper` provides white fields and the main canvas. `ink` carries primary text; `muted` supports navigation, weekday labels, metadata, and help. `line` divides primary regions. The editor uses `panel-line`; fields use `field-line`; compact event actions use `event-action-line`. Labels, placeholders, adjacent-month dates, scrollbars, and selected text have their own extracted tokens in the frontmatter. `status` is the green status-message text.

**The Selection Rule.** A filled blue date means selected. A thin blue inset outline means today when it is not selected. Selection takes visual precedence when the two coincide.

## Typography

Use Segoe UI with the sans-serif fallback throughout. There are no bundled display fonts. The body is compact and readable; the month title provides the strongest content hierarchy without an oversized display treatment. Frontmatter records the actual sizes and tracking. Date numbers use tabular numerals. Supporting copy varies by context: normal inherited line height for metadata, 1.5 for empty-state copy, 1.55 for introductions and hints, and 1.3 for status messages. Active tabs and event-form titles use weight 650; primary actions use 600.

## Layout

The implemented Chrome popup has a fixed viewport of 760 × 590px. Its outer body does not scroll. Main content is a vertical flex stack with 20px top and 24px inline padding, 16px gaps, and no bottom padding. Header, navigation, and footer stay outside the flexible scrolling view.

The calendar view has a flexible month column and a fixed 270px editor, separated by 24px. Its grid row is `minmax(0,1fr)` so content stays constrained. The editor scrolls internally; its event list has a 104px maximum height. The month grid has seven equal columns with 4px gaps and 40px-tall date buttons. These are the effective values after the late stylesheet overrides, replacing the original 43px date height. The calendar summary has a 13px top margin after the override. Six calendar rows must fit with that summary.

The footer is at least 34px high; its device-storage note is pushed right with an automatic left margin. Import review rows use 22px / 125px / flexible columns with 8px gaps. Paired fields share available width with 8px gaps. There are no width-responsive breakpoints in the stylesheet; do not infer a mobile layout.

## Elevation & Depth

Surfaces are flat. White and pale-blue backgrounds, thin borders, and spacing create hierarchy. There are no ambient or floating shadows. The sole box-shadow is today's inset date outline (`inset 0 0 0 1px var(--blue)`), a state indicator rather than elevation.

## Shapes

Use the observed radius roles in the frontmatter: fields are slightly tighter than buttons; dates are more rounded; the day editor has the broadest rounding. Event dots and the legend are circular. Navigation tabs are square and borderless, with a 3px active underline rounded only at its top corners. Thin strokes define fields and separators. The icon is a simple stroked calendar with rounded stroke ends and joins.

## Components

### Buttons

Ordinary buttons have a thin neutral border and at least 34px height; hover adds pale blue. Primary buttons fill blue and darken on hover. The Today button has 15px inline padding. Month arrows are 30px wide, have a transparent border, and use 16px inline SVG icons. Compact event actions use 12px text, 26px minimum height, and transparent backgrounds. Disabled buttons use opacity 0.55 and a wait cursor.

### Navigation

Calendar, Import syllabus, and Backup are plain-text buttons with 24px gaps above a divider. Active navigation uses blue text, weight 650, and the underline. JavaScript supplies `aria-current="page"` for the active view. Hover changes text to blue without adding a background.

### Date grid

Date buttons use full-date accessible labels and `aria-pressed` selection state. Today additionally receives `aria-current="date"`. Only the selected date (or the month fallback when selection is outside the visible grid) is in the Tab sequence. Left/right arrows move selection by one day; up/down arrows move it by seven, including across month boundaries, then focus the selected date. Selection refreshes the day editor. Small dots indicate dates with events; selected dots become white. Adjacent-month dates remain available in a subdued color.

### Day editor and events

The pale-blue panel groups its date heading, compact event list, and bordered event form. Empty copy has a stronger first line and quieter explanation. Event rows have fine bottom separators, wrapping titles, muted metadata, and compact edit/delete actions. The Save event action spans the form width; Cancel edit appears during editing.

### Inputs and import review

Inputs, selects, and textareas use white surfaces, thin blue-gray borders, visible labels, and blue carets. Date and time fields use 12px text and 34px minimum height. Textareas resize vertically up to 150px. Import candidates pair a native blue-accent checkbox with editable date/title fields and muted source context. File fields have transparent backgrounds.

### Focus and motion

Buttons and form controls show a 2px blue `:focus-visible` outline with a 3px offset. Preserve it on all interactive states. Buttons transition background over 0.12s with `ease`; reduced-motion preference removes transitions. Status feedback uses a polite live region, with compact Undo actions where supplied by the workflow.

## Do's and Don'ts

### Do:
- **Do** preserve the familiar seven-column calendar and distinct today/selection treatments.
- **Do** keep visible labels, keyboard date movement, focus outlines, and reviewable import fields.
- **Do** check six-row months in the actual fixed popup dimensions.
- **Do** keep blue signals and pale-blue grouping consistent across views.

### Don't:
- **Don't** introduce decorative slogans, eyebrow labels, ornamental cards, or ambient shadows.
- **Don't** replace the calendar with a promotional dashboard or enlarge type at the expense of its working area.
- **Don't** imply responsive layouts, synchronization, notifications, or other behavior absent from the implementation.

## React/TypeScript migration update (November 2, 2026)

The blue-and-white design is preserved in React components. Shared tokens live in `src/styles/tokens.css`; base, calendar, and import styles have separate files. The production toolbar viewport remains 760 × 590. Below 600px, the development preview stacks the calendar and editor, wraps settings/footer content, and allows vertical scrolling. Candidate rows stack below 420px. Keyboard controls now include Home/End and month/year Page Up/Down movement. Import review adds select-all/clear-selection controls. Loading and error states have visible feedback. `REVIEW.md` is the historical design refresh; `MIGRATION.md` records the current implementation and checks.
