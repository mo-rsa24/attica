"""Checks that every working feature of the current screens has a labelled home in the new designs."""
import re, sys
from pathlib import Path
ROOT = Path(sys.argv[1])
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else None
K = [
 ('My Events','Create link for each role','My-Work','Create event','Navbar and empty state'),
 ('My Events','Draft: Resume','My-Work','Continue editing','Event detail'),
 ('My Events','Draft: Delete with confirm','My-Work','Delete this draft?','Event detail'),
 ('My Events','Published: View and Open','My-Work','Open event page','Event detail'),
 ('My Events','Draft and published counts','My-Work',"'Drafts'",'Filter tabs'),
 ('My Events','Loading, error with Try again, empty','My-Work','Try again','Page states'),
 ('My Events','Artist: booking requests with bid','Provider-Work','bid R','My bookings tab'),
 ('My Events','Artist: Open chat, or Chat unavailable','Provider-Work','Chat unavailable','My bookings tab'),
 ('My Events','Artist statuses Successful, Rejected','Provider-Work','Rejected,','My bookings tab'),
 ('My Events','Service: offerings with category, price, rating','Provider-Work','rated 4.6','My offerings tab'),
 ('My Events','Venue: listings with address, capacity, price','Provider-Work','holds 400','My venues tab'),
 ('My Events','Empty text per role','Provider-Work','No offerings yet.','Each listing tab'),
 ('Event page','Banner image','Event-Page','has-photo','Poster'),
 ('Event page','Category, name, date, venue','Event-Page','{{e.category}}','Poster'),
 ('Event page','About text','Event-Page','About this event','Main column'),
 ('Event page','Event image','Event-Page',"The organizer's event photo",'Main column'),
 ("Event page","What's included",'Event-Page',"What's included",'Main column'),
 ('Event page','Date and time','Event-Page','Date and time','Good to know'),
 ('Event page','Venue name and address','Event-Page','{{e.venue}}','Poster and Where'),
 ('Event page','Guest count, without calling it attendance','Event-Page','Planned for','Good to know'),
 ('Event page','Theme','Event-Page',"'Theme'",'Good to know'),
 ('Event page','Loading and not found','Event-Page','We could not find this event','Page states'),
 ('Organizer dashboard','Scheduling','My-Work','Calendar','Page header'),
 ('Organizer dashboard','Messages','My-Work','Messages','Page header'),
 ('Organizer dashboard','Pending and confirmed work','My-Work',"'Requests'",'Requests and Bookings tabs'),
 ('Organizer dashboard','Add Providers, Find Providers','My-Work','Find providers','Event detail'),
 ('Organizer dashboard','Cancel a booking with confirm','My-Work','Yes, cancel','Provider row'),
 ('Organizer dashboard','Message a provider','My-Work',"action('Message'",'Provider row'),
 ('Organizer dashboard','Open a request or booking','My-Work','opens request','Provider row and lists'),
 ('Organizer dashboard','Bid or final amount','My-Work','R 6,500','Provider row'),
 ('Organizer dashboard','Booking notes','My-Work','sound check','Provider row'),
 ('Organizer dashboard','Browse artists when empty','My-Work','Browse artists','Empty state'),
 ('Provider dashboard','Set Availability','Provider-Work','Availability','Page header'),
 ('Provider dashboard','Accept','Provider-Work','>Accept<','Request card'),
 ('Provider dashboard','Propose: start, end, rate, message','Provider-Work','Rate (ZAR, optional)','Request card'),
 ('Provider dashboard','Decline with a reason','Provider-Work','Confirm decline','Request card'),
 ('Provider dashboard','Expiry countdown','Provider-Work','Expires in','Request card'),
 ('Provider dashboard','Awaiting and previous requests','Provider-Work','Previous requests','Requests tab'),
 ('Provider dashboard','Active and past bookings','Provider-Work','Past bookings','Bookings tab'),
 ('Provider dashboard','Calendar, next 30 days','Provider-Work','Next 30 days','Calendar tab'),
 ('Provider dashboard','Setup warning','Provider-Work','Finish your setup','Page state'),
 ('Provider dashboard','View full details','Provider-Work','View full details','Request card'),
 ('Availability','Display name, city, country, timezone','Availability','Africa/Lagos','Your profile'),
 ('Availability','Booking mode, all 3','Availability','approval_required','How you take bookings'),
 ('Availability','Notice, horizon, cancellation window','Availability','Cancellation window','How you take bookings'),
 ('Availability','Allow reschedule, require message','Availability','Require a message','How you take bookings'),
 ('Availability','Add and delete weekly windows','Availability','Add window','Weekly availability'),
 ('Availability','Add and delete blackout dates','Availability','Add blackout','Blackout dates'),
 ('Availability','Back to dashboard when finished','Availability','Save and go to my work','Page foot'),
 ('Ticket buyer','Page exists and names tickets','My-Tickets','My tickets','Now lists real reservations'),
]
src = {b: (ROOT / f'{b}.dc.html').read_text().replace('&amp;', '&') for b in {k[2] for k in K}}
lost = [k for k in K if k[3] not in src[k[2]]]
print(f'features checked: {len(K)}')
print(f'features with no home: {len(lost)}')
for k in lost: print('  MISS', k[0], '|', k[1], '|', k[3])
if OUT:
    rows = '\n'.join(f'| {a} | {b} | {c.replace("-", " ")} | {e} |' for a, b, c, d, e in K)
    OUT.write_text(rows + '\n')
sys.exit(1 if lost else 0)
