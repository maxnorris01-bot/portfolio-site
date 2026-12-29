// (re)Locate's words. Which cities there are, and what is said of each before its file loads, come from the city list at the data
// address (src/relocate/catalog.ts).

export type CityId = string

export type CityInfo = {
  id: CityId
  name: string
  /** As the city search lists it, and other words that find it. */
  label: string
  also?: string
  /** The state whose schools a state position compares against. */
  state: string
  /** Empty where the city has no block group crime figures, as are the years. */
  crimePeriod: string
  /** The same, short enough to sit on screen beside a figure. A region's members carry their own years. */
  crimeYear: string
  /** Set where the crime figures are not a full year. */
  partYear?: string
  /** Only for a region of several cities. */
  region?: {
    /** Why its schools have no rank, while the results are not in the city file. */
    ranksPending: string
    /** Where to look up the schools of one address. */
    addressCheck: { district: string; label: string; url: string }
  }
}

export const relocatePage = {
  title: '(re)Locate',
  lead: 'If you move to this city, which neighborhood fits you? Set what matters and the neighborhoods are ranked against each other.',
  pageTitle: '(re)Locate — Max Norris',
  pageDescription: 'Rank the parts of a city by what matters to you: crime, schools, parks, groceries, commute, home prices and more.',
  blockGroups:
    'The colored shapes are Census block groups, a few hundred to a few thousand residents each. Figures and crime counts that small are noisy.',
  modes: {
    best: 'Scored by each neighborhood’s best block group, out of 100.',
    whole: 'Scored by the average of its block groups, weighted by residents, out of 100.',
  },
  regionOrder: 'Searching a view compares only the block groups at least partly inside the dashed edge; scores and ranks stay as they are for the whole map.',
  score:
    'The score is the weighted average of where a block group stands among the city’s ranked block groups on each priority; 100 is best on all. A figure a block group lacks is scored as the city average (the middle rank) and the block group is marked.',
  schoolRanks:
    'City ranks and state positions are calculated by (re)Locate from state test results. Test results tend to track family income and are not a full measure of a school.',
  ratingRanks:
    'City ranks and positions are calculated by (re)Locate from DC’s own School Report Card score, which counts test results and how groups of students, including income and race groups, do. A rank is not a full measure of a school.',
  filters:
    'Only the filters that are on count. One a city does not have, or has about the same everywhere, is left out of the score.',
  schoolScoring:
    'For the score, each assigned school’s state position is weighted by the share of residents assigned to it (shares are scaled to 100%), then the levels are averaged.',
  departments: 'Crime figures from different police departments are not directly comparable: they count offenses differently.',
  listScoring: 'Where a district publishes no boundaries, the score uses the average of all its schools of each level, which is not any address’s school.',
  notComparable: 'Do not compare crime figures between cities: they cover different periods, count dates differently and come from different police records.',
  diversity:
    'Diversity is the chance that two residents picked at random belong to different groups (1 minus the sum of each group’s share squared), using the eight Census race and ethnicity groups shown in a profile. 0% means everyone is in one group. It is shown for information and is never part of the score.',
}

export const demographicLabels: Record<string, string> = {
  white: 'White',
  black: 'Black',
  american_indian: 'American Indian or Alaska Native',
  asian: 'Asian',
  pacific_islander: 'Native Hawaiian or Pacific Islander',
  other: 'Some other race',
  two_or_more: 'Two or more races',
  hispanic: 'Hispanic or Latino (any race)',
}
