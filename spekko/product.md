# Card Factory

## Goal

Let a person generate custom Magic: The Gathering cards for Commander that are
valid under the rules, have a clear role in some strategy of the format, and
sit in a reasonable power range, with optional card art. The person also keeps
a collection, builds decks and prints cards. The full goal is in
`specs/spec.md`, "Goal".

## Users

Commander players. In local mode, one person on their own Windows computer. In
hosted mode, anyone with a free account on the public website. Both bring their
own API key (OpenAI, Anthropic or Google) and pay the provider directly.

## Out of scope

The list is in `specs/spec.md`, "Out of scope": among others, billing,
advertising and telemetry, sharing between people, formats other than
Commander, and cards with more than one face.

## Deliveries

In order. Each is something a person can see working; only the next one or two
need detail. A tick means it is on the main branch.

The rules, the acceptance criteria and the task detail of each group are in
`specs/tasks.md`, under the milestone named in its heading. A group is finished
when its goal and demo there are met, with its manual checks recorded.

### Delivered: the text generator (Milestones 0 to 4 and 6)

- [x] The application starts with a double click and stops after the last tab
- [x] The card database is built from Scryfall, with its state on screen
- [x] A person generates a Commander card from an idea, checked for cost, color identity and type
- [x] The person picks the generation effort and sees each step while it runs
- [x] The same request works with OpenAI, Anthropic and Google
- [x] Cards are kept in a library, with edits, quick adjustments and versions

### Before the art: dependency findings

- [ ] The frontend dependency audit passes again, with `vite` 7.3.8 and
      `parse5` 8.1.1 or later (`spekko/context.md`, "Already failing")

### v1: art (Milestone 7)

- [ ] A person generates art for a saved card with OpenAI and sees the image
      beside the card text; when art is not available, Status and Result say why
      (from T90, T43, T50, T51, T58, T101, T99, T68)
- [ ] The same with Google, and the connection test tries the image key
      (from T44, T91, T101)
- [ ] A person asks for art in the card request and gets text and art together
- [ ] A person uploads their own image as the art of a card
- [ ] Each version keeps its art, and the library shows it
- [ ] A reference image guides the art, and an uploaded image gets a card frame

### v1: rules validation (Milestone 5)

- [ ] A card with a type or subtype that does not exist is rejected with its cause
- [ ] An invented keyword is rejected, and the revision fixes it when it can
- [ ] A card with too much text or too many abilities is rejected (RN-20 has an open limit)
- [ ] A person fixes parts of the card in the request: types, mana value, power and toughness, loyalty
- [ ] The database build shows its download progress and leaves no leftover file

### v1: base card (Milestone 8)

- [ ] A person picks an existing card and printing as the example for a new card
- [ ] The generated image follows the frame of the chosen printing
- [ ] A person makes a custom art version of an existing card
- [ ] Every generated image has the Card Factory set symbol (RN-62 waits for the image)

### v1: Portuguese cards (Milestone 9)

- [ ] A person generates a card in Portuguese, checked with the official terms

### v1: public release (Milestone 10)

- [ ] A version tag builds the release zip and the built frontend in CI
- [ ] A fresh clone starts with a double click
- [ ] The README guides a new user, with the license and the community files
- [ ] Every screen shows the fan content notice and the link to the source
- [ ] The full manual checklist passes on a clean Windows computer

### v2: settings (Milestone 10b)

- [ ] A person sets providers, models and keys on a Settings screen

### v2: accounts and the hosted site (Milestones 11 and 12)

- [ ] A person creates an account, signs in and changes or resets the password
- [ ] In hosted mode each account sees only its own cards
- [ ] A card is generated with a key kept only in the browser
- [ ] Accounts have limits and can be deleted, and visitors see only the public screens
- [ ] The reference database is refreshed from Status, and weekly on the site
- [ ] The site runs on its domain and keeps its data across versions

### v2: collection (Milestone 13)

- [ ] A person keeps a collection of printings and custom cards, with prices
- [ ] The collection shows its totals and statistics

### v2: decks (Milestone 14)

- [ ] A person builds a deck of existing and custom cards
- [ ] The deck is checked for Commander, with its statistics
- [ ] The deck shows what is owned and what is missing

### v2: import, export and backup (Milestone 15)

- [ ] A person pastes a list and reads what was understood before confirming
- [ ] A deck or collection is exported as a list, and a deck as a picture
- [ ] A person downloads a backup and restores it

### v2: print and extras (Milestone 16)

- [ ] A person finds tokens and other extras
- [ ] A person prints sheets at the real card size, or downloads them as PDF

### v2: art selection (Milestone 17)

- [ ] A person chooses another printing or their own art for an entry
- [ ] A person uses community art from an order file or a pasted link
