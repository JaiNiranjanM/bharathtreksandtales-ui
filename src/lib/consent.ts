/** The participant consent text. Safe for browser and server. Change CONSENT_VERSION whenever the wording changes. */
export const CONSENT_VERSION = "2026-12-27";
export const CONSENT_TITLE = "Participant Consent & Declaration";

export interface ConsentSection {
  title: string;
  intro?: string[];
  list?: string[];
  after?: string[];
}

export const CONSENT_SECTIONS: ConsentSection[] = [
  {
    title: "Voluntary Participation",
    intro: [
      "I hereby voluntarily agree to participate in the trek, trip, hiking expedition, spiritual tour or other travel activity organized by Bharath Treks and Tales (BTT).",
      "I understand that participation is entirely voluntary and that I am responsible for assessing my physical fitness and suitability for the selected activity.",
    ],
    list: [
      "I have read the trip itinerary, difficulty level, inclusions and exclusions shared by BTT, and I am comfortable with them.",
      "I am 18 years of age or older, or this form is being completed by my parent or legal guardian.",
    ],
  },
  {
    title: "Health & Medical Declaration",
    intro: ["I confirm that:"],
    list: [
      "I am physically and mentally fit to participate in the selected activity.",
      "I have disclosed any relevant medical conditions, allergies, injuries, disabilities or medications to the BTT organizers.",
      "I will inform the organizers immediately if I experience any discomfort, illness or health-related concern during the trip.",
      "I understand that certain activities may involve physical exertion, uneven terrain, steep climbs, altitude changes and unpredictable weather.",
      "I will carry my own regular medicines and any personal medical supplies I may need.",
      "I understand that the trek leader may ask me to slow down, rest, turn back or withdraw from an activity if they believe it is unsafe for me or for the group, and I will follow that decision.",
    ],
  },
  {
    title: "Acknowledgement of Risks",
    intro: [
      "I understand that trekking, hiking, road travel, outdoor activities and adventure trips involve inherent risks, including but not limited to:",
    ],
    list: [
      "Slips, trips, falls and injuries.",
      "Weather changes, rain, heat, cold and difficult terrain.",
      "Fatigue, dehydration, altitude-related discomfort and physical exhaustion.",
      "Wildlife, insects and natural environmental hazards.",
      "Road and transportation-related risks.",
      "Delays, route changes and unforeseen circumstances.",
      "Landslides, flooding, river or stream crossings, slippery rocks and falling objects.",
      "Remote locations with limited or no mobile network, electricity, medical facilities or rescue access.",
      "Basic food, water and accommodation, and changes in diet or water that may upset my health.",
    ],
    after: ["I voluntarily accept these inherent risks associated with participation."],
  },
  {
    title: "Participant Responsibilities",
    intro: ["I agree to:"],
    list: [
      "Follow all safety instructions given by BTT trip coordinators, trek leaders and authorized guides.",
      "Stay with the designated group and avoid wandering away without permission.",
      "Follow the planned route, timings and activity guidelines.",
      "Wear appropriate clothing, footwear and safety equipment.",
      "Avoid alcohol, drugs or any prohibited substances during activities.",
      "Respect local communities, religious places, wildlife and the environment.",
      "Take responsibility for my personal belongings and valuables.",
      "Not engage in reckless, dangerous or unauthorized activities.",
      "Inform the trek leader before leaving the group or changing the plan, and never trek alone or after dark without permission.",
      "Follow the rules of forest departments, temples, local authorities and the law, and carry a valid photo ID during the trip.",
      "Not litter, use plastic carelessly, light fires, or disturb plants, animals or local people.",
      "Be responsible for any damage I cause to property, vehicles, stays or the environment.",
      "Understand that, if I misbehave during the trek or trip in a way that puts myself or others at risk, BTT may ask me to leave the trip, and no refund will be given in that case.",
    ],
  },
  {
    title: "Emergency Medical Assistance",
    intro: [
      "I authorize BTT organizers to arrange reasonable emergency assistance or medical transportation if required during the trip.",
      "I authorize BTT to contact my emergency contact and to share my medical information and details with doctors, hospitals, rescue teams and trip captains where needed for my safety.",
      "I understand that medical expenses, hospitalization, medicines and other treatment costs are my responsibility, unless otherwise expressly agreed in writing or covered by applicable insurance.",
      "I understand that, in rare cases where rescue or evacuation from a remote area is needed, the cost of it may be my responsibility where applicable.",
    ],
  },
  {
    title: "Limitation of Liability",
    intro: [
      "I understand that BTT will take reasonable precautions and make appropriate arrangements for the planned activities.",
      "To the extent permitted by applicable law, I acknowledge that BTT is not responsible for risks inherent to outdoor activities, unforeseen natural events, third-party actions or circumstances beyond its reasonable control.",
      "I understand that transport, stay, guide and other service providers are independent third parties, and that BTT is not responsible for the loss, theft or damage of my personal belongings.",
      "Nothing in this declaration excludes liability that cannot legally be excluded, including liability arising from negligence or wilful misconduct where applicable.",
    ],
  },
  {
    title: "Minors",
    intro: [
      "Participants below 18 years of age must have the consent of a parent or legal guardian. The parent or legal guardian must complete and sign the required consent declaration.",
      "The parent or legal guardian accepts the risks and responsibilities of this declaration on behalf of the minor, and confirms that the minor is fit to take part.",
    ],
  },
  {
    title: "Photography & Media Consent",
    intro: [
      "I understand that photographs and videos may be captured during BTT trips for documentation and promotional purposes.",
      "My consent for using identifiable photographs or videos in BTT's social media, website and promotional materials is optional and can be provided separately.",
      "Photographs, videos and other media that I share in the trip group (such as the WhatsApp group) or with BTT may be used by BTT, and BTT has the right to use them for documentation, social media, its website and promotional purposes.",
    ],
  },
  {
    title: "Cancellation & Itinerary Changes",
    intro: [
      "I understand that itineraries, schedules, routes and activities may change due to weather, government restrictions, safety concerns, transportation issues or other unforeseen circumstances.",
      "I agree to follow reasonable changes communicated by the organizers. Applicable booking cancellation and refund policies will govern refunds.",
      "I understand that BTT may cancel, postpone or reschedule a trip because of safety, weather, government orders or too few participants, and will offer a reschedule or refund as per its policy.",
    ],
  },
  {
    title: "Final Declaration & Consent",
    intro: ["I hereby confirm that:"],
    list: [
      "I have read and understood all the above terms.",
      "The information provided by me is accurate and complete.",
      "I am voluntarily participating in the activity.",
      "I agree to follow BTT's safety instructions, rules and guidelines.",
      "I understand and acknowledge the inherent risks associated with the selected trip or trek.",
      "I am not under the influence of alcohol or any prohibited substance, and I will not be during the trip.",
      "I agree that BTT may keep my name and contact details and contact me about future trips and events. I can ask BTT at any time to stop.",
    ],
  },
];
