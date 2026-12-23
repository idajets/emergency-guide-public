/* Data for the offline tools. Plain JS so it also works when opened from file:// (no fetch).
   Every list needs checking by 5 against the named sources before release. */
window.TOOLS_DATA = {
  checklists: [
    {
      id: "gobag", title: "Go-bag",
      source: "Based on BBK Ratgeber für Notfallvorsorge (Notgepäck) and ready.gov Build a Kit. Check against current versions.",
      groups: [
        { name: "Documents and money", items: [
          "ID cards or passports (copies in a waterproof bag too)",
          "Health insurance cards and vaccination records",
          "Copies of important documents (birth and marriage certificates, insurance, property)",
          "Cash in small notes and coins",
          "Written list of emergency contacts and phone numbers"
        ]},
        { name: "Water and food", items: [
          "Drinking water for at least 2 days",
          "Food that keeps and needs no cooking, for at least 2 days",
          "Cup, cutlery and a can opener"
        ]},
        { name: "Health", items: [
          "First aid kit",
          "Personal medicines for several days, with a list of doses",
          "Spare glasses or contact lenses",
          "Hygiene items, toilet paper and hand sanitiser",
          "Dust or FFP2 masks"
        ]},
        { name: "Light, power and information", items: [
          "Battery or hand-crank radio",
          "Torch or head torch with spare batteries",
          "Power bank and phone charging cable",
          "Whistle to signal for help"
        ]},
        { name: "Clothing and shelter", items: [
          "Weatherproof jacket, warm layers, sturdy shoes",
          "Change of underwear and socks",
          "Blanket or sleeping bag, emergency foil blanket",
          "Work gloves"
        ]},
        { name: "Other", items: [
          "Spare house and car keys",
          "Pocket knife or multi-tool",
          "Matches or lighter in a waterproof bag",
          "Items for children, pets or people who need care"
        ]}
      ]
    },
    {
      id: "home", title: "Home supplies",
      source: "Based on BBK Ratgeber für Notfallvorsorge, which recommends supplies for 10 days, including 2 litres of liquid per person per day. Check against current version.",
      groups: [
        { name: "Water and drinks", items: [
          "2 litres per person per day for 10 days (20 litres each)",
          "Extra water for hygiene, or filled containers ready to fill when warned",
          "Water purification tablets or a filter"
        ]},
        { name: "Food (10 days)", items: [
          "Grains, pasta, rice, crispbread",
          "Tinned vegetables, pulses and fruit",
          "Tinned fish or meat, or other long-life protein",
          "Long-life milk, nuts, honey, oil",
          "Food for babies, special diets and pets",
          "Note best-before dates and use and replace stock in rotation"
        ]},
        { name: "Cooking without power", items: [
          "Camping stove or fondue set with fuel, only used outdoors or with good ventilation as the maker says",
          "Matches and lighters"
        ]},
        { name: "Light and heat", items: [
          "Torches and spare batteries",
          "Candles and tea lights, never left alone",
          "Warm blankets and sleeping bags",
          "Battery or hand-crank radio with spare batteries"
        ]},
        { name: "Hygiene and health", items: [
          "Soap, toilet paper, rubbish bags",
          "Household first aid kit",
          "Personal medicines for the whole household",
          "Disinfectant and disposable gloves"
        ]},
        { name: "Safety", items: [
          "Fire extinguisher or fire blanket",
          "Smoke alarms working",
          "Carbon monoxide alarm if you use any fuel-burning device",
          "Cash at home"
        ]}
      ]
    },
    {
      id: "family", title: "Family plan",
      source: "Based on ready.gov Make a Plan and BBK guidance. Check against current versions.",
      groups: [
        { name: "Warnings", items: [
          "NINA warning app installed and your area set",
          "Cell Broadcast warnings switched on in phone settings",
          "Everyone knows what the warning siren tones mean",
          "Local radio station frequency written down"
        ]},
        { name: "Contacts", items: [
          "Everyone knows 112 (fire and ambulance) and 110 (police)",
          "Emergency card filled in for each person",
          "One contact outside the area everyone checks in with",
          "Contact numbers written on paper, not only in phones"
        ]},
        { name: "Meeting places", items: [
          "Meeting place near home (if you have to leave the house)",
          "Meeting place outside your area (if you can't get home)",
          "Agreed what to do if the phone network is down"
        ]},
        { name: "Home", items: [
          "Everyone knows where to turn off water, gas and electricity",
          "Everyone knows where the go-bags and first aid kit are",
          "Plan for children at school or nursery",
          "Plan for older people, people with disabilities and pets",
          "Neighbours who may need help identified"
        ]},
        { name: "Practice", items: [
          "Plan talked through with everyone",
          "Leaving the house practised",
          "Supplies checked and refreshed this year"
        ]}
      ]
    }
  ],

  card: [
    { k: "name", label: "Full name" },
    { k: "dob", label: "Date of birth" },
    { k: "blood", label: "Blood type", type: "select", options: ["", "Unknown", "A+", "A-", "B+", "B-", "AB+", "AB-", "0+", "0-"] },
    { k: "allergies", label: "Allergies", type: "textarea" },
    { k: "meds", label: "Medicines and doses", type: "textarea" },
    { k: "conditions", label: "Medical conditions", type: "textarea" },
    { k: "c1", label: "Emergency contact 1 (name and phone)" },
    { k: "c2", label: "Emergency contact 2 (name and phone)" },
    { k: "c3", label: "Contact outside the area (name and phone)" },
    { k: "doctor", label: "Doctor (name and phone)" },
    { k: "insurance", label: "Health insurance" },
    { k: "address", label: "Home address" },
    { k: "meeting", label: "Family meeting places", type: "textarea" },
    { k: "notes", label: "Other notes (language, disabilities, pets)", type: "textarea" }
  ],

  radio: {
    source: "Frequencies to be checked by 5 against BNetzA (Bundesnetzagentur) allocations and the IARU Region 1 band plan before release.",
    rows: [
      { what: "Regional public radio (ARD)", freq: "Varies by region (FM, DAB+)", note: "Main source of official warnings in Germany. Add yours above." },
      { what: "PMR446 walkie-talkies", freq: "446.00625 to 446.19375 MHz, channels 1 to 16, 12.5 kHz apart", note: "Licence-free in the EU. Range is usually a few hundred metres to a few km." },
      { what: "Freenet (Germany only)", freq: "149.0250, 149.0375, 149.0500, 149.0875, 149.1000, 149.1125 MHz", note: "Licence-free in Germany, 6 channels." },
      { what: "CB radio", freq: "26.965 to 27.405 MHz, 40 channels (channel 9 = 27.065 MHz)", note: "Channel 9 is traditionally used for emergency calls." },
      { what: "Marine VHF channel 16", freq: "156.800 MHz", note: "Distress and calling at sea. Needs a licence to transmit except in real distress." },
      { what: "Aviation emergency", freq: "121.500 MHz", note: "Listen only, unless you are aircrew." },
      { what: "Amateur 2 m calling", freq: "145.500 MHz (FM)", note: "Licence needed to transmit. Listening is allowed." },
      { what: "Amateur 70 cm calling", freq: "433.500 MHz (FM)", note: "Licence needed to transmit. Listening is allowed." }
    ]
  }
};
