# EVO's design

You picked A, **Paper**. This file is the set of rules it follows, so anything added later still looks like it belongs.

## The idea

Mumbai tells you what's on through paper: a race bib, a cinema ticket, a gig poster, a hall ticket, a fest pass. In EVO every plan is the paper it would leave behind, pasted on a painted city wall.

**One skeleton, eleven papers.** On every card the date comes first, then the name, one line about it, the place, the price, whether you can go, and the buttons. That order never moves. The paper, ink, lettering, edges and movement change with the section.

## The wall

Two bands of old Mumbai house paint with a dark line between them. The colours and the shadow follow the real time of day.

| Time | Upper wall | Lower wall | Shadow |
|---|---|---|---|
| Day | `#dfeadd` | `#277a69` | Straight down |
| Dawn | `#f0cfcb` | `#38707a` | To the right |
| Golden hour | `#f4c568` | `#1d6f6b` | Long, to the left |
| Night | `#33595c` | `#17383d` | Soft, under a tube light |
| Rain | `#a9b9b4` | `#356159` | Blurred, with a damp patch |

## Inks

| Ink | Colour | Used for |
|---|---|---|
| Black | `#000000` | All main text |
| Ballpoint blue | `#1c3fb5` | Notes about you: who it suits, what to try |
| Stamp purple | `#5a2b8a` | "You can go", "Check first" and other stamps |
| Red | `#cf1f1c` | Warnings and closing dates |

## Lettering

| Typeface | Where |
|---|---|
| Khand | Dates, prices, buttons, most headings |
| Mukta | Everything you read. Marathi too |
| Yatra One | Painted page names |
| Kalam | Handwriting |
| Rozha One | Culture |
| Anek | Play, Campus, After Dark |
| Overpass | Ride, as on highway signs |
| Eczar | Outdoors |
| Shrikhand | Wild Cards |
| Handjet | Build, as on a dot-matrix printer |

All of them are free to use and stored in the project. Reading text is 17 px, and lines stay under 80 characters.

## The eleven papers

| Section | The paper | Its world |
|---|---|---|
| Run | A race bib with safety pins | Sunrise on Marine Drive, with runners |
| Ride | A green highway sign | A night road with light trails |
| Skate and Street | A photocopied zine with cut-out letters | A wall of copies and stickers |
| Play | Court paint | A court from above and a tin scoreboard |
| IIT IIM | An exam hall ticket with a roll number | A print of that campus, with a tournament draw |
| Campus | A fest pass on a lanyard | The campus of the fest you're reading |
| After Dark | A fluorescent gig poster | Deep black, one neon ink per poster |
| Build | Engineering paper with printer holes | A blueprint |
| Culture | An old cinema ticket | A hand-painted hoarding and its bulbs |
| Outdoors | A survey map | Contour lines and one red trail |
| Wild Cards | A lottery ticket | Foil and scratch cards |

## Abroad

Abroad is the airmail counter. Each trip is an envelope with a red and blue edge.

| Piece | What it is |
|---|---|
| A short trip | An airmail envelope. The stamp is an engraving of the city, and the postmark counts the days left |
| A summer programme | An airline baggage tag |
| What it costs | A cash memo, one line per cost |
| Visas | A passport page |
| Exchange rates | A travel agent's rate card |
| The page top | An airline route map with lines out of Mumbai |
| On Home | A slip with an airmail edge, only when something closes within a week |

Nothing here may look like a real letter or invitation from a university. The sender is always EVO's own list. `scripts/make-stamps.mjs` makes the stamps.

## The other pages

| Page | What it is |
|---|---|
| Radar | A folded road map, with the index at its back |
| My plan | A spiral notebook with pasted ticket stubs |
| Stamps | A black album page |
| Circle | A pocket phone diary with step letters |
| Ask EVO | A station's enquiry window |
| Add an event | A printer's counter, then a proof to check |
| Control room | A station master's desk |
| Settings | A railway pass form |
| Sign in | The slip a watchman fills in at the gate |

## Spacing

Only these sizes: **4, 8, 12, 16, 24, 32, 48, 72**. The page edge on a phone is 20 px, a card's inside is 20 px, and cards sit 28 px apart. Nothing is ever placed on top of text, and tape and pins stay clear of it.

## Phone and Mac

The iPhone 17 comes first: one column, five tabs at the bottom, buttons at least 44 px tall. The Mac isn't a stretched phone. It gets a rail of tear-off tickets and the tear-off calendar on the left, and more than one column of paper. On a page about one event, fest or trip, the paper on the left stays in view while you read the right side. If it's taller than the window, it scrolls to its end first.

## Movement

- One moment per page. Cards don't fade up one after another.
- Papers straighten when you point at them, tabs lift when you're on them, and Save lands like a stamp.
- Nothing flickers faster than twice a second.
- With Reduce Motion on, everything stays still and nothing is lost.

## When something is missing

Loading, empty, offline and error screens use the same paper as the section you're in. Each one says what happened and what you can do. No signal shows one quiet line, because everything you've already opened still works.

## Words

- Sentence case, short and plain. Buttons say what happens: "Register your team", not "Submit".
- An unknown thing says "Not stated".
- Colour is never the only signal. A stamp has words, and a warning has an icon and words.

## What EVO avoids

Purple-blue gradients, glass cards, Inter, emoji as icons, rows of identical rounded cards, small capital labels above headings, dots between facts, arrows on buttons, invented numbers and filler text.

## Pictures

- Campus photos are free-licensed and name the photographer. The source confirms the college.
- Ten campuses had no such photo, so I drew their architecture. The app calls them drawings.
- An organiser's poster is shown from the organiser's own page, with credit.
- The stamps in Abroad are free-licensed photos turned into engravings. Each photographer is named under the list.
- Instagram and YouTube load only when you tap them.
