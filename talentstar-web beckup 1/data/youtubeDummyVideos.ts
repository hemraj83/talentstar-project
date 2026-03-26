export type YouTubeTabType = "forYou" | "following" | "live" | "shorts" | "trending"
export type YouTubeCategory = "singing" | "dance" | "acting" | "comedy" | "magic"

export type YouTubeVideo = {
  id: string
  title: string
  category: YouTubeCategory
  type: YouTubeTabType
  thumbnail: string
  creator: string
  views?: number
  duration?: string
}

export const YOUTUBE_DUMMY_VIDEOS: YouTubeVideo[] = [
  { id: "1", title: "Amazing Vocal Cover - Live Performance", category: "singing", type: "forYou", thumbnail: "https://picsum.photos/seed/ts1/640/360", creator: "TalentKid", views: 1284000 },
  { id: "2", title: "Street Dance Battle Finals", category: "dance", type: "forYou", thumbnail: "https://picsum.photos/seed/ts2/640/360", creator: "DanceStar", views: 842000 },
  { id: "3", title: "Quick Comedy Skit - 45 sec", category: "comedy", type: "shorts", thumbnail: "https://picsum.photos/seed/ts3/640/360", creator: "LaughMaster", duration: "0:45", views: 2100000 },
  { id: "4", title: "Magic Card Trick Revealed", category: "magic", type: "trending", thumbnail: "https://picsum.photos/seed/ts4/640/360", creator: "MagicMira", views: 3200000 },
  { id: "5", title: "Dramatic Monologue - Shakespeare", category: "acting", type: "forYou", thumbnail: "https://picsum.photos/seed/ts5/640/360", creator: "StageActor", views: 156000 },
  { id: "6", title: "Choreography Tutorial - 30 sec", category: "dance", type: "shorts", thumbnail: "https://picsum.photos/seed/ts6/640/360", creator: "DanceStar", duration: "0:30", views: 1890000 },
  { id: "7", title: "Acoustic Singing Session - Live", category: "singing", type: "live", thumbnail: "https://picsum.photos/seed/ts7/640/360", creator: "TalentKid", views: 45000 },
  { id: "8", title: "Stand-up Comedy Special", category: "comedy", type: "trending", thumbnail: "https://picsum.photos/seed/ts8/640/360", creator: "LaughMaster", views: 890000 },
  { id: "9", title: "Following: New Dance Drop", category: "dance", type: "following", thumbnail: "https://picsum.photos/seed/ts9/640/360", creator: "DanceStar", views: 234000 },
  { id: "10", title: "Vocal Warm-up - 20 sec", category: "singing", type: "shorts", thumbnail: "https://picsum.photos/seed/ts10/640/360", creator: "TalentKid", duration: "0:20", views: 567000 },
  { id: "11", title: "Live Battle: Singing vs Dance", category: "singing", type: "live", thumbnail: "https://picsum.photos/seed/ts11/640/360", creator: "BattleHost", views: 78000 },
  { id: "12", title: "Following: Magic Tutorial", category: "magic", type: "following", thumbnail: "https://picsum.photos/seed/ts12/640/360", creator: "MagicMira", views: 125000 },
  { id: "13", title: "Acting Audition Tape", category: "acting", type: "forYou", thumbnail: "https://picsum.photos/seed/ts13/640/360", creator: "StageActor", views: 89000 },
  { id: "14", title: "Quick Magic - 15 sec", category: "magic", type: "shorts", thumbnail: "https://picsum.photos/seed/ts14/640/360", creator: "MagicMira", duration: "0:15", views: 1900000 },
  { id: "15", title: "Dance Crew Performance", category: "dance", type: "trending", thumbnail: "https://picsum.photos/seed/ts15/640/360", creator: "DanceStar", views: 2100000 },
  { id: "16", title: "Following: Acoustic Cover", category: "singing", type: "following", thumbnail: "https://picsum.photos/seed/ts16/640/360", creator: "TalentKid", views: 198000 },
  { id: "17", title: "Improv Comedy - 50 sec", category: "comedy", type: "shorts", thumbnail: "https://picsum.photos/seed/ts17/640/360", creator: "LaughMaster", duration: "0:50", views: 445000 },
  { id: "18", title: "Stage Acting Masterclass", category: "acting", type: "forYou", thumbnail: "https://picsum.photos/seed/ts18/640/360", creator: "StageActor", views: 312000 },
  { id: "19", title: "Close-up Magic Live Stream", category: "magic", type: "live", thumbnail: "https://picsum.photos/seed/ts19/640/360", creator: "MagicMira", views: 52000 },
  { id: "20", title: "Top 10 Singing Moments", category: "singing", type: "trending", thumbnail: "https://picsum.photos/seed/ts20/640/360", creator: "TalentKid", views: 1650000 },
]
