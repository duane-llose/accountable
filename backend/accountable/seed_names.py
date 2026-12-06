"""Made-up names for the sample data. None of them is a real company or person."""

INDUSTRIES = [
    "Construction",
    "Education",
    "Financial services",
    "Healthcare",
    "Hospitality",
    "Logistics",
    "Manufacturing",
    "Retail",
]

# Company names are a place-like word and a word that fits the industry.
COMPANY_PREFIXES = [
    "Larchmont", "Halberd", "Tessaly", "Mossgrove", "Redfern", "Quillfield", "Ivel", "Corvane",
    "Kestrel", "Saltmarsh", "Pinecrest", "Orrin", "Dunmore", "Ashby", "Brightwater", "Vantor",
    "Harwick", "Fenmore", "Calder", "Westbrook", "Glenhollow", "Marlow", "Thornbury", "Elmstead",
    "Ravensworth", "Ottery", "Blackwood", "Stonebridge", "Wexley", "Amberly", "Copperfield", "Hollins",
    "Kingsmere", "Lindell", "Northgate", "Oakhurst", "Penrith", "Rosedale", "Silverton", "Tamsin",
    "Underhill", "Varden", "Whitcombe", "Yarrow", "Bramley", "Cresswell", "Dovecote", "Easterly",
    "Fairhaven", "Greystone", "Highmoor", "Ironbridge", "Juniper", "Kelso", "Lowther", "Merriden",
    "Netherby", "Oakmere", "Pembury", "Quarrington", "Riverside", "Sedgwick", "Tolland", "Uplands",
]

COMPANY_SUFFIXES = {
    "Construction": ["Builders", "Construction", "Contracting", "Civil", "Homes", "Structures"],
    "Education": ["Schools Trust", "Academy", "College", "Learning", "Education Group", "Institute"],
    "Financial services": ["Insurance", "Capital", "Partners", "Wealth", "Credit Union", "Mutual"],
    "Healthcare": ["Health", "Clinics", "Dental Group", "Medical", "Care", "Pharmacy"],
    "Hospitality": ["Hotels", "Hospitality", "Inns", "Resorts", "Dining Group", "Leisure"],
    "Logistics": ["Freight", "Logistics", "Haulage", "Shipping", "Transport", "Distribution"],
    "Manufacturing": ["Manufacturing", "Engineering", "Industries", "Components", "Fabrication", "Works"],
    "Retail": ["Retail", "Foods", "Stores", "Outfitters", "Market", "Home & Garden"],
}

FIRST_NAMES = [
    "Nadia", "Tom", "Amara", "Daniel", "Priya", "Isaac", "Grace", "Marcus", "Hannah", "Olivia",
    "Kenji", "Samuel", "Elena", "Raj", "Chloe", "Leo", "Fatima", "Owen", "Sofia", "Ethan",
    "Maya", "Lucas", "Aisha", "Noah", "Ingrid", "Mateo", "Zara", "Felix", "Yara", "Hugo",
    "Lena", "Arjun", "Clara", "Tariq", "Bianca", "Rowan", "Mei", "Callum", "Esther", "Diego",
    "Freya", "Kofi", "Nina", "Theo", "Ruth", "Sanjay", "Lucia", "Jonah", "Anouk", "Malik",
]

LAST_NAMES = [
    "Kerr", "Okafor", "Osei", "Ferreira", "Raman", "Moreno", "Whitfield", "Hale", "Lindqvist", "Brandt",
    "Watanabe", "Adeyemi", "Sorokina", "Patel", "Martens", "Castell", "Haddad", "Pryce", "Albescu", "Novak",
    "Delacroix", "Strand", "Mensah", "Achterberg", "Quill", "Ibarra", "Thorne", "Varga", "Nakamura", "Ellery",
    "Fairweather", "Gallo", "Holm", "Iversen", "Jaramillo", "Kowalczyk", "Lindgren", "Murrow", "Nyberg", "Oyelaran",
    "Penhaligon", "Quintero", "Rasmussen", "Sato", "Tremaine", "Ulloa", "Vance", "Wilder", "Yeoh", "Zielinski",
]

# Mostly managers and directors, as the intent asks.
JOB_TITLES = [
    "Operations Director", "IT Manager", "Head of Finance", "Procurement Manager", "Director of Sales",
    "Finance Director", "Operations Manager", "Head of IT", "Project Manager", "Marketing Manager",
    "Customer Service Manager", "Managing Director", "Facilities Manager", "Head of Operations",
    "Supply Chain Director", "Practice Manager", "General Manager", "Technology Director",
    "Commercial Director", "HR Manager", "Office Manager", "Business Analyst", "Purchasing Coordinator",
]

DEAL_NAMES = [
    "Fleet tracking rollout", "Claims workflow automation", "Warehouse scanning", "Clinic scheduling",
    "Patient portal license", "MES integration", "Security audit", "ERP connector", "Support renewal",
    "Cloud migration", "Kiosk software", "BI dashboards", "Booking engine", "Inventory analytics",
    "Year-end close training", "Document management", "Data platform support", "Staff onboarding portal",
    "Route planning pilot", "Practice management upgrade", "POS integration", "Guest wifi analytics",
    "Reporting suite", "Field service app", "Meter data pipeline", "Payroll integration",
    "Customer portal build", "Network refresh", "Backup and recovery", "Mobile ordering app",
    "Compliance reporting", "Learning platform", "Procurement workflow", "Asset tracking",
    "Help desk outsourcing", "E-commerce replatform", "Loyalty program", "Quality inspection app",
    "Contract management", "Energy monitoring",
]

CALL_NOTES = [
    "Agreed to review pricing with finance on Friday.",
    "Walked through the rollout plan. They want a phased start.",
    "Discussed timelines. Budget is approved for this quarter.",
    "Scanner trial going well. Needs sign-off from finance.",
    "Asked for two customer references in their industry.",
    "Raised concerns about data migration. Booked a technical session.",
    "Confirmed the decision makers and the next steps.",
    "Talked through support levels. They prefer the standard plan.",
    "Reviewed the pilot results. Positive feedback from the team.",
    "Went over the contract terms. Legal will reply next week.",
    "Intro call. Current system is reaching end of life.",
    "Checked in after the demo. A few follow-up questions on reporting.",
]

EMAIL_NOTES = [
    "Sent the draft order form.",
    "Shared the upgrade plan and timeline.",
    "Sent the revised scope with the reduced first phase.",
    "Followed up with the security questionnaire answers.",
    "Sent case studies from two similar customers.",
    "Shared the pricing breakdown by site.",
    "Sent the meeting notes and the agreed next steps.",
    "Sent the renewal quote for next year.",
    "Replied with the integration details they asked for.",
    "Sent the proposal for review.",
]

NOTE_NOTES = [
    "Wants an on-site demo in the new year before sign-off.",
    "New finance lead started this month. Need to reintroduce ourselves.",
    "Competing quote from another vendor, about 10% lower.",
    "Budget cycle starts in April. Keep in touch until then.",
    "Very happy with the support team so far.",
    "Their IT team is small, so they value a managed service.",
    "Prefers email over calls.",
    "Expanding to two new sites next year.",
    "Met at the regional trade show. Interested in a pilot.",
    "Procurement needs three quotes before approving.",
]

FOLLOW_UP_TASKS = [
    "Call about the claims proposal",
    "Send case studies",
    "Confirm pilot dates",
    "Chase the signed order form",
    "Pricing call",
    "Send the revised scope",
    "Demo for the operations team",
    "Check budget timing",
    "Prepare the intro deck",
    "Book the technical session",
    "Send the renewal quote",
    "Follow up on the security questionnaire",
    "Agree the rollout dates",
    "Review the contract changes",
    "Schedule the training sessions",
]

ORG_NOTES = [
    "Long-standing customer. Prefers quarterly reviews.",
    "Growing quickly. Several new sites planned.",
    "Introduced by a partner.",
    "Price sensitive. Decisions go through a committee.",
    "Keen on automation to reduce manual work.",
    None,
    None,
]
