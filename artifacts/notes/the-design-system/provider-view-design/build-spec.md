# Building the artist, venue and service provider view

This spec is for the styling pass in Phase 12 of the [roadmap](../../../../ROADMAP.md), after board row
E-1. It gives every provider one view with a banner, a face, a gallery and full-screen photos, so an
organizer can choose by looking. The design is the "Artist, venue or service" board on the Other screens
page of [the design canvas](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), at version
`1795434020-d93a`. Its source is [the board](Provider-View.dc.html) with [its styles](provider.css), and
it uses generated sample pictures, so no real person's photo is on the canvas.

Row P-2 builds only the round photo or initials on the artist row. Everything else here waits for E-1.

## What replaces what

| Design mode | Replaces | Route |
|---|---|---|
| Inside an event | Leaving the workspace to read a profile | A sheet over the calendar in `/events/new`, with the event's provider list beside it |
| Full profile, artist | `ArtistProfilePage.jsx` | `/artists/:id` |
| Full profile, venue | `LocationDetailPage.jsx` | `/locations/:id` |
| Full profile, service | `ListingPage.jsx` | `/services/:id` |
| My own profile | The portfolio upload button and the profile edit pages | The same route, when the viewer owns the listing |

## How media behaves

**Face.** People get a circle. Venues and services get a rounded square, so a person and a place read
differently at a glance. A provider with no picture, or a picture that fails to load, shows initials on
a dark background. A stock photo is never used.

**Banner.** The banner is the first wide photo in the gallery until a stored banner exists. A provider with
no photo gets a short plain dark header, so the page never shows an empty image frame.

**Gallery.** One, two, three, four and five or more items each have their own layout. The fifth tile
shows how many more there are. A failed image shows "Image unavailable" and keeps its place.

**Full-screen view.** A tile opens the photos with previous, next, a thumbnail strip, a caption and a count
such as "3 of 10". Arrow keys move, Escape closes, and focus returns to the tile.

**Video.** A video appears as the first gallery tile with a play mark and its length, and plays in the
full-screen view.

**Your own profile.** The owner can change the banner and face, use any photo as the banner, remove a
photo, and add photos or a video link.

## What each provider shows

| Provider | Facts in the header | Tabs | Fields it reads |
|---|---|---|---|
| Artist | Genre, rating, bookings, fee | Photos, About, Posts, Reviews, Events | `Artist`, `ArtistPortfolioItem`, `ArtistPost` |
| Venue | Capacity, province, price, rating | Photos, About, Reviews | `Location`, `LocationImage`, `FloorPlan`, `virtual_tour_url`, `parking_info`, `is_wheelchair_accessible` |
| Service | Category, guests, price, rating | Photos, About, Reviews | `Service`, `ServiceImage`, `Vendor`, `VendorProfile.profile_picture`, amenities |

## What has to change first

1. **Stored banner and video need a migration and the owner's yes.** `Artist` has no banner or video
   field, and `ArtistPortfolioItem` holds images only.
2. **The stock fallback goes.** `ArtistCard.jsx` falls back to one stock photo, and 27 of the 35 artists in
   the database copy have no picture.
3. **Bookable artists need media.** Of the 9 active artist listings with a linked artist, 1 has a photo and
   0 have a gallery. The 10 artist records holding all 71 portfolio photos have no active listing.
4. **Broken media is repaired.** 4 of the 22 service gallery files are missing, and 9 of the 49 venue
   images point at Google thumbnails that can disappear.

## The owner's decision still open

The design leaves an artist's email and phone number off the page and offers Message instead. Today's
page shows both to everyone signed in. Removing them changes what organizers can do, so the owner confirms
it before the build.

## How to prove it

1. All 6 sample providers render in all 8 mode and media combinations at 1440, 1000 and 390 pixels, with
   no horizontal overflow, no text below WCAG AA contrast and no control under 24 pixels. [The check
   output](provider-view-checks.txt) records this for the design.
2. A browser test opens an artist from the workspace, moves through the photos by keyboard, sends a request
   and returns to the event with the draft unchanged.
3. An artist with no photo shows initials on every screen, and no page requests the stock image.
4. A large gallery loads only the images on screen until the full-screen view opens.
