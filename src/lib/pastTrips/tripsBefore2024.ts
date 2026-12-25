import type { CompletedTrip } from "../completedTrips";
import { placeholderPhotos } from "./images";

// These trips ran under the old name of Bharath Treks & Tales.
const ORGANIZER = "Bharath Treks & Tales";
const ON_ENQUIRY = "Shared on enquiry";

/** Completed trips from 2024 and earlier, built from the old itinerary documents. */
export const tripsBefore2024: CompletedTrip[] = [
  {
    id: "ct101",
    slug: "puligundu-melpadi-gnanamalai-2022",
    title: "Puligundu Rock Trek, Melpadi & Gnanamalai",
    organizer: ORGANIZER,
    category: ["trekking", "spiritual", "oneday", "group"],
    state: "Andhra Pradesh",
    location: "Puligundu, near Chittoor",
    startDate: "2022-08-06",
    datesLabel: "6 August 2022",
    durationLabel: "1 Day",
    groupsFrom: ["Chennai"],
    costLabel: ON_ENQUIRY,
    ...placeholderPhotos("mountain", "mist", "temple", "camp"),
    temples: [
      "Puligunteswara Temple, Puligundu",
      "Somanadheeswarar Temple, Melpadi",
      "Gnanamalai Subramaniyaswamy Temple",
    ],
    highlights: [
      "Climb the twin-rock hill of Puligundu, about 1,000 feet high, whose peak looks like a Siva Lingam",
      "Darshan at the Puligunteswara temple at the base and on the narrow summit",
      "Return stop at Melpadi Somanadheeswarar and Gnanamalai Subramaniyaswamy temples",
    ],
    itinerary: [
      {
        day: "Day 1",
        date: "6th August 2022, Saturday",
        activities: [
          "Start from Chennai at 5 AM and pick up at Mahindra World City by 6 AM",
          "Reach the base of Puligundu around 10:30 AM",
          "Trek to the top of the hill for darshan, then return to the base",
          "Leave for Chennai around 2 PM",
          "On the way, visit Melpadi Somanadheeswarar Temple and Gnanamalai Subramaniyaswamy Temple",
          "Back in Chennai around 9 PM",
        ],
      },
    ],
  },
  {
    id: "ct102",
    slug: "kasi-varanasi-pilgrimage-2023",
    title: "Kasi (Varanasi) Pilgrimage",
    organizer: ORGANIZER,
    category: ["spiritual", "family", "group"],
    state: "Uttar Pradesh",
    location: "Varanasi (Kasi)",
    startDate: "2023-03-08",
    datesLabel: "8 - 12 March 2023",
    durationLabel: "5 Days / 4 Nights",
    groupsFrom: ["Tamil Nadu"],
    costLabel: ON_ENQUIRY,
    ...placeholderPhotos("temple", "mist", "temple", "camp"),
    temples: ["Kasi"],
    highlights: [
      "A family pilgrimage to Kasi for 14 travellers, aged 25 to 78",
      "Stay at the Sri Kasi Nattukottai Nagara Chatram, Varanasi",
    ],
    itinerary: [
      {
        day: "Days 1 - 5",
        date: "8th - 12th March 2023",
        activities: [
          "Arrive in Varanasi on 8th March",
          "Stay at Sri Kasi Nattukottai Nagara Chatram until 12th March",
        ],
      },
    ],
  },
  {
    id: "ct103",
    slug: "panchakedar-badrinath-2023",
    title: "Panchakedar & Badrinath Yatra",
    organizer: ORGANIZER,
    category: ["trekking", "spiritual", "group"],
    state: "Uttarakhand",
    location: "Kedarnath, Madhmaheshwar, Tungnath, Kalpeshwar & Badrinath",
    // The plan has no calendar dates, only weekdays. This date is used just to place the trip in 2023.
    startDate: "2023-06-01",
    datesLabel: "2023",
    durationLabel: "11 Days / 10 Nights",
    groupsFrom: ["Chennai"],
    costLabel: ON_ENQUIRY,
    ...placeholderPhotos("mountain", "mist", "temple", "camp"),
    temples: [
      "Kedarnath",
      "Madhmaheshwar",
      "Tungnath",
      "Kalpeshwar",
      "Trijuginarayan",
      "Guptakashi",
      "Badrinath",
    ],
    highlights: [
      "Four of the five Panch Kedar shrines: Kedarnath, Madhmaheshwar, Tungnath and Kalpeshwar",
      "Full-day trek from Sonprayag to Kedarnath and a trek to Madhmaheshwar",
      "Darshan at Trijuginarayan and Guptakashi",
      "Two days at Badrinath",
    ],
    itinerary: [
      {
        day: "Day 1",
        date: "Thursday",
        activities: [
          "Chennai to Delhi in the evening, reaching by about 9 PM",
          "Night train from Nizamuddin (NZM) at 11:50 PM",
        ],
      },
      {
        day: "Day 2",
        date: "Friday",
        activities: ["Reach Haridwar by 4 AM and check in at the hotel", "Travel to Sonprayag for the night halt"],
      },
      {
        day: "Day 3",
        date: "Saturday",
        activities: ["Full-day trek from Sonprayag to Kedarnath (Panch Kedar)", "Night halt at Kedarnath"],
      },
      {
        day: "Day 4",
        date: "Sunday",
        activities: [
          "Darshan at Kedarnath, then half-day trek back to Sonprayag",
          "Visit Trijuginarayan",
          "Night halt at Guptakashi",
        ],
      },
      {
        day: "Day 5",
        date: "Monday",
        activities: ["Visit the Guptakashi temple", "Travel to Ukhimath for the night halt"],
      },
      {
        day: "Day 6",
        date: "Tuesday",
        activities: ["Trek to Madhmaheshwar (Panch Kedar)"],
      },
      {
        day: "Day 7",
        date: "Wednesday",
        activities: ["Darshan at Madhmaheshwar and trek down", "Travel to Chopta"],
      },
      {
        day: "Day 8",
        date: "Thursday",
        activities: [
          "Visit Tungnath",
          "By noon, travel to Kalpeshwar (Panch Kedar)",
          "Night halt at Joshimath",
        ],
      },
      {
        day: "Days 9 - 10",
        date: "Friday & Saturday",
        activities: ["Visit Badrinath", "Night halt at Badrinath"],
      },
      {
        day: "Day 11",
        date: "Sunday",
        activities: ["Flight from Dehradun, reaching Chennai by night"],
      },
    ],
  },
];
