package com.thinkfirst.shield.data

data class RecoveryQuest(
    val id: String,
    val title: String,
    val domain: String,
    val prompt: String,
    val soloTargetWords: Int,
    val hintText: String
)

data class HabitScenarioItem(
    val id: String,
    val subject: String,
    val situation: String,
    val bestChoice: String, // "avoid" | "guided" | "appropriate"
    val explanation: String
)

object RecoveryContent {
    val quests: List<RecoveryQuest> = listOf(
        RecoveryQuest(
            id = "q-explain-simple",
            title = "Explain Without Jargon",
            domain = "Memory & Recall",
            prompt = "Pick a topic you studied this week and explain how it works in 2–3 plain sentences as if teaching a 12-year-old.",
            soloTargetWords = 20,
            hintText = "Start with one everyday comparison ('It works a bit like...') before naming the rule."
        ),
        RecoveryQuest(
            id = "q-spot-assumption",
            title = "Hidden Assumption Check",
            domain = "Critical Reasoning",
            prompt = "Claim: 'Students who use AI get higher grades, so AI always improves learning.' Write the biggest flaw in this reasoning.",
            soloTargetWords = 18,
            hintText = "Compare finishing an assignment faster vs. actually remembering the idea on a closed-book test."
        ),
        RecoveryQuest(
            id = "q-two-solutions",
            title = "Two Paths Problem Solve",
            domain = "Problem Solving",
            prompt = "You keep opening Gemini or ChatGPT automatically whenever homework gets hard. Design 2 practical changes to break that reflex.",
            soloTargetWords = 20,
            hintText = "Think about adding friction before opening AI AND picking one tiny first step you can do solo."
        ),
        RecoveryQuest(
            id = "q-outline-first",
            title = "Draft Before Asking",
            domain = "Independent Writing",
            prompt = "Write a 3-bullet mini-outline arguing for or against banning phones in classrooms—using only your own ideas.",
            soloTargetWords = 20,
            hintText = "Bullet 1: main claim. Bullet 2: strongest reason. Bullet 3: one counterpoint and your reply."
        ),
        RecoveryQuest(
            id = "q-remix-idea",
            title = "3 Fresh Study Ideas",
            domain = "Creative Ideation",
            prompt = "Invent 3 ways to practice a difficult subject without reading notes passively or asking an AI chatbot.",
            soloTargetWords = 18,
            hintText = "Try turning concepts into flashcards, quick sketches, debates, or teaching aloud."
        ),
        RecoveryQuest(
            id = "q-recall-sprint",
            title = "Closed-Book Recall",
            domain = "Memory & Recall",
            prompt = "Write down 3 key ideas you actually remember from your last class, then name 1 gap you still need to check yourself.",
            soloTargetWords = 20,
            hintText = "Struggling to recall for 30 seconds strengthens memory far more than re-reading an AI summary."
        )
    )

    val habitScenarios: List<HabitScenarioItem> = listOf(
        HabitScenarioItem(
            id = "h-essay-first",
            subject = "Writing",
            situation = "You have an essay due tomorrow and ask AI to write the full first draft before brainstorming.",
            bestChoice = "avoid",
            explanation = "Letting AI write your draft skips the thinking step where you organize arguments and build your own voice."
        ),
        HabitScenarioItem(
            id = "h-check-work",
            subject = "Math",
            situation = "You solved 5 algebra problems yourself and now ask AI to point out where your reasoning slipped.",
            bestChoice = "guided",
            explanation = "Trying first and using AI only to critique your steps builds real problem-solving skill."
        ),
        HabitScenarioItem(
            id = "h-quiz-prep",
            subject = "Study",
            situation = "After reading a chapter, you ask AI to generate 5 practice quiz questions so you can test yourself.",
            bestChoice = "appropriate",
            explanation = "Generating active-recall practice questions strengthens memory without handing you ready-made answers."
        ),
        HabitScenarioItem(
            id = "h-summarize-skip",
            subject = "Reading",
            situation = "You paste an entire article into Gemini and read only the bullet summary instead of reading the source.",
            bestChoice = "avoid",
            explanation = "Skipping the original text weakens reading comprehension and makes you miss nuance and bias."
        ),
        HabitScenarioItem(
            id = "h-brainstorm-after",
            subject = "Projects",
            situation = "You write down 3 project ideas first, then ask AI for 1 counterpoint or blind spot in each idea.",
            bestChoice = "guided",
            explanation = "Your original thinking leads the work; AI acts only as a sparring partner afterward."
        ),
        HabitScenarioItem(
            id = "h-format-notes",
            subject = "Organization",
            situation = "You ask AI to turn your messy typed notes into a tidy study table without changing your ideas.",
            bestChoice = "appropriate",
            explanation = "Light formatting of your own completed work saves time while keeping all the learning yours."
        )
    )
}
