# Context

Domain glossary for the advent calendar platform. Terms only — no implementation
detail, no decisions, no schema. If you need the *why* behind a choice, look in
`docs/adr/`.

## Core terms

### Calendar

One community's advent calendar, for one year. It has a name, a Day for every
date from its Start to the 24th of December, and a Curator. A Calendar belongs to exactly one year; running the same thing
again next December means creating a new Calendar, not reopening this one.

### Curator

The person who created a Calendar. There is exactly one per Calendar.

Deliberately not called *admin*. "Admin" is reserved for platform staff — using
it for the person who made a calendar would make that distinction impossible to
name.

A Curator can see *who* has claimed each Day, but not *what* they submitted. The
surprise belongs to the Curator too — except on a Self-filled Calendar, where
the Curator sees every Day's contents.

### Self-filled

A Calendar whose Curator fills every Day themselves rather than sending round a
Submit slug. The Curator picks the Day for each Submission instead of being
dealt one, and sees what is behind every door — including any a Contributor
filled before the Calendar became self-filled. The Curator chooses it when
creating the Calendar (off by default) and may switch it in Settings; an Admin
can too, from the Admin list.

### Admin

Platform staff. An Admin signs in like a Curator but sees every Calendar on the
platform, and may delete a Calendar outright or delete the Submission on any Day
of a Calendar that is not yet an Archive. From the Admin list an Admin sees who
claimed a Day, never what they submitted. An Admin may also open any Calendar's
backend and act there as its Curator — with the Curator's own blindness, and
the Curator's own ways past it.

### Day

A position within a Calendar, from 1. A Day is a slot, not a date: Day 7 is the
seventh door, and it reveals on the seventh date from the Calendar's Start. The
last Day reveals on the 24th of December. Before 2026, every Calendar had
twenty-five Days and Day N revealed on the Nth of December.

Keep the two senses apart. "Day" always means the position. When the calendar
date is meant, say so explicitly.

A Day is either claimed (it has a Submission) or empty. A Contributor's
Submission is dealt a random empty Day until five days before Day 1, then the
earliest empty one — even a Day that has already revealed — so the first doors
fill first. Until the Calendar is an Archive, a Curator may fill, empty or move
any Day, opened or not — what goes behind an opened door is their call. A moved
Submission's target holder shifts to the closest Day free. Changing the Start is
the exception: refused once a claimed Day has opened (see Start).

### Start

Where a Calendar's Days begin: on Advent Sunday — the fourth Sunday before
Christmas, which falls between the 27th of November and the 3rd of December —
or on the 1st of December. Advent Sunday is the default. The Curator, or an
Admin, may change it until a claimed Day has revealed; every Submission keeps
the date it reveals on, so changing the Start renumbers Days rather than
moving dates.

### Submission

One Contributor's claim on one Day. Carries the name they want to be credited
under, an optional link to themselves, and one Track per Variant.

A Submission is made once and can be edited afterwards by whoever holds its edit
link. It is live the moment it is made — nobody approves it.

### Contributor

A person who makes a Submission. Contributors have no accounts and no verified
identity: the name attached to a Submission is free text they typed, and two
Contributors may well claim the same one.

Distinct from the Curator, though a Curator may also contribute to their own
Calendar.

### Track

One piece of music: where to hear it, who made it, what it's called, why the
Contributor chose it, and where to buy it. A Track is always a link to somewhere
else — nothing is hosted here.

### Variant

The axis along which a Day's Tracks differ from one another. A Calendar's
Variants are the same for every Day in it.

A Calendar has either two Variants, `light` and `heavy`, or one, `track`. The
Curator chooses when creating the Calendar, and it is fixed after. A Day holds
one Track per Variant. With two, a viewer reads the Calendar one Variant at a
time, switching between them; with one, there is nothing to switch.

## Access and naming

### Slug

A Calendar's readable address, derived from its name when the Calendar is
created and fixed after, so links already sent keep working. Being readable, it is also guessable — a Slug is a name, not a secret.

### Submit slug

A separate secret used to claim a Day and make a Submission. Never derived from
the Calendar's name.

The two are separate because they are shared with different intent and at
different times: the Slug is what you send round in December, the Submit slug is
what you send round beforehand.

### Public

A Calendar that is listable. New Calendars start Public; the Curator can unmark
it. Public is about *discovery*, not
access: a Calendar that is not public is simply not advertised, and its Slug
still works for anyone holding it.

## Time

### Reveal

A Day becoming visible. Days reveal one at a time, one per date, in order.

Reveal is an honour system, judged against the viewer's own device. It is a
social convention the platform presents, not a rule it enforces.

### Archive

What a Calendar becomes once its year is over, on the 1st of January:
permanently readable, every Day open, no further Submissions. From its last Day
until then, every Day is open but can still be filled or changed. Archived Calendars are never deleted, except by an Admin.
