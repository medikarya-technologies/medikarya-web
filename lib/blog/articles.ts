// The blog's articles, in one place: the article pages, the blog's sitemap entries and the Markdown copies
// (/blog/<slug>.md, lib/seo/markdown.ts) all read from here, so they cannot drift apart.

export type BodyBlock =
    | { type: "heading"; text: string }
    | { type: "paragraph"; text: string }
    | { type: "callout"; text: string; href: string; linkLabel: string }

/** A real, named person. Fill these only with the person's agreement and their real role. */
export interface ArticlePerson {
    name: string
    /** As it should be printed: "MBBS student, Maulana Azad Medical College", "Consultant physician" */
    role: string
    /** Their profile page, if they have one (LinkedIn, an institution page) */
    url?: string
}

export interface Article {
    title: string
    category: string
    categoryColor: string
    date: string
    isoDate: string
    author: string
    /**
     * The person who wrote it, when the article is signed by someone rather than the team. Shown under the title and
     * used as the article's author in its structured data (a named author is a trust signal for health content).
     */
    byline?: ArticlePerson
    /** A doctor who checked the clinical content: printed as "Clinically reviewed by" and given as reviewedBy. */
    reviewedBy?: ArticlePerson
    readTime: string
    /** Last real edit, if after isoDate (dateModified in the structured data). */
    updatedIsoDate?: string
    /** Search-result snippet, when the intro does not work as one. */
    description?: string
    intro: string
    keywords: string[]
    body: BodyBlock[]
    fullArticle?: boolean
    wordCount?: number
}

export const ARTICLES: Readonly<Record<string, Article>> = {
    "how-to-improve-clinical-reasoning-mbbs": {
        title: "How to Improve Your Clinical Reasoning as an MBBS Student",
        category: "Study Tips",
        categoryColor: "bg-emerald-50 text-emerald-700 border-emerald-100",
        date: "January 1, 2027",
        isoDate: "2027-01-01",
        author: "MediKarya Founding Team",
        readTime: "7 min read",
        wordCount: 1430,
        fullArticle: true,
        keywords: ["how to improve clinical reasoning", "clinical reasoning MBBS", "clinical reasoning for medical students", "how to think like a doctor", "differential diagnosis practice", "MBBS study tips India"],
        description: "Clinical reasoning is a skill you can train. Three patients worked through step by step, the habits that build reasoning, and a 30-minute daily routine for MBBS students.",
        intro: "Most MBBS students know more medicine than they can use. Give them a chapter on iron deficiency and they can recite it; give them a tired student who gets breathless on the hostel stairs and they are not sure where to begin. That gap is clinical reasoning, and it is a skill you can train like any other. Here is how, with three patients worked through.",
        body: [
            { type: "heading", text: "Reasoning Runs the Other Way" },
            { type: "paragraph", text: "Textbooks run from the disease to the patient: here is the condition, here are its causes, its features, its tests and its treatment. Patients run the other way. They arrive with a complaint, and you have to work backwards from it to the disease. If all your study runs in the textbook's direction, you get very good at recognising a disease once it has been named for you, and much less good at naming it yourself." },
            { type: "paragraph", text: "So the single biggest change you can make is to practise in the direction you will use it: start from a complaint and reason your way to a diagnosis and a plan. Everything below is a way of doing that." },
            { type: "heading", text: "Patient 1: Start From the Complaint, Then Find the Cause" },
            { type: "paragraph", text: "A 19-year-old college student has felt worn out for three months. She gets breathless climbing the stairs to her hostel room and feels dizzy when she stands up quickly. Her pulse is fast. Before you open a book, ask what makes a young woman tired and breathless on exertion. Anaemia belongs near the top of the list, and on examination her conjunctivae and palms are pale." },
            { type: "paragraph", text: "This is where many students stop: anaemia, done. But anaemia is a finding, not a diagnosis. The next question is why she is anaemic, and the history answers it if you ask. Her periods have been heavy since school: more than a week long, with clots, and she changes pads every couple of hours on the worst days. She is vegetarian, drinks tea with meals and has no black stools or weight loss. India's heavy menstrual bleeding workflow (ICMR, December 2025) starts the same way, with a history that covers bleeding disorders, thyroid disease and contraception such as an IUCD, and a check that she is not pregnant." },
            { type: "paragraph", text: "Then let the tests discriminate rather than decorate. Small, pale red cells with a high red cell distribution width and a low ferritin mean iron deficiency. In India, keep thalassaemia trait in mind as the alternative: it also gives small red cells, but the ferritin is normal or high and the RDW is often normal. A haemoglobin of 9.5 g/dL would be moderate anaemia by the Anemia Mukt Bharat cut-offs for non-pregnant women (8.0 to 10.9 g/dL)." },
            { type: "paragraph", text: "The full diagnosis is iron deficiency anaemia from heavy menstrual bleeding, and it changes the plan: treat the anaemia and the bleeding together, or the iron you give will keep running out. The lesson carries to every patient. When you reach a label, ask what caused it." },
            { type: "heading", text: "Patient 2: Always Name the One You Cannot Afford to Miss" },
            { type: "paragraph", text: "A differential is more useful in three parts than as a long list: your working diagnosis, a real alternative, and the diagnosis you cannot afford to miss. The third one is the habit that protects patients, because it forces you to look for the dangerous explanation even when the likely one fits." },
            { type: "paragraph", text: "A tall, thin 20-year-old man felt a sudden, sharp pain on the left side of his chest while sitting in a lecture, and he has been short of breath since. It hurts to breathe in. On the left the breath sounds and vocal fremitus are reduced. Pneumothorax is the working diagnosis until the X-ray says otherwise. Pulmonary embolism can also present with sudden pleuritic pain and breathlessness, so it earns its place in the differential. And the one you cannot miss is a tension pneumothorax, so you check for it on purpose: a trachea and mediastinum pushed away from the affected side would mean tension. His are central and he is stable." },
            { type: "paragraph", text: "Writing the three parts down before you look at any answer is what turns this into practice. It also guards against two of the commonest causes of diagnostic error: anchoring on the first idea, and closing the case before the evidence is in." },
            { type: "heading", text: "Patient 3: Learn When the Clock Matters" },
            { type: "paragraph", text: "A 41-year-old shopkeeper has had a high fever for five days. This morning her temperature is normal, but her abdomen hurts, she has vomited three times and she is drowsy and listless. A student reading facts in isolation might see a settling fever and think she is getting better. A student reasoning about dengue knows the opposite can be true." },
            { type: "paragraph", text: "Dengue has a critical phase around the time the fever settles, usually between days 3 and 7 and lasting 24 to 48 hours, when plasma leaks out of the vessels and shock can develop. Abdominal pain, persistent vomiting and lethargy are among the WHO warning signs. Her systolic pressure may still look normal, because compensated shock shows itself first as a pulse pressure narrowing below 20 mmHg, a fast pulse, cold peripheries and a slow capillary refill. Hypotension comes late. India's national dengue guideline (NCVBDC, 2023) sets out how to treat compensated shock, before the blood pressure falls." },
            { type: "paragraph", text: "The reasoning lesson is about time and trends. One reading rarely tells the story; the direction it is moving in does. And some patients will not wait for you to finish thinking, so part of reasoning is knowing which findings mean act now." },
            { type: "heading", text: "Ask Why at Every Step" },
            { type: "paragraph", text: "Every finding in those three patients has a reason behind it, and asking for it is how facts join up. Why is the anaemic student's pulse fast? Her heart is beating faster to deliver enough oxygen with less haemoglobin. Why does the pulse pressure narrow in dengue shock? The heart is pumping less blood with each beat, which lowers the systolic pressure, while the vessels clamp down to hold the pressure up, which keeps the diastolic high. Once you can explain a finding like this, you will recognise it in a patient who does not look like the textbook." },
            { type: "paragraph", text: "If you cannot explain something in plain words, that is a gap worth finding before an exam or a ward round finds it for you." },
            { type: "callout", text: "A simple way to find those gaps is to explain a diagnosis as if to a friend outside medicine. More on that in", href: "/blog/feynman-technique-clinical-reasoning", linkLabel: "The Feynman Technique for Clinical Reasoning" },
            { type: "heading", text: "Get Feedback on Your Reasoning, Not Just Your Answer" },
            { type: "paragraph", text: "MCQs are useful, but they test whether you can recognise the right option among four. Patients do not offer options. After any case, whether from the ward, a textbook or a simulated patient, compare your process with the expert's, not just your final answer. Which question did you not ask? Which test did you order that would not have changed anything? Did you name a can't-miss diagnosis, and did you look for it?" },
            { type: "paragraph", text: "Keep a short mistake log: the patient, what you missed, why you missed it, and what you will do next time. Reread it every week. Most students find they make the same two or three mistakes over and over, and once you can see them, they are much easier to fix." },
            { type: "heading", text: "A 30-Minute Daily Routine" },
            { type: "paragraph", text: "Reasoning improves with regular short practice more than with occasional long sessions. A routine that fits around classes and postings:" },
            { type: "paragraph", text: "Ten minutes on one patient, starting from the complaint. Use a patient from your posting, a textbook vignette with the diagnosis covered, or a simulated case. Write your three-part differential before you read on." },
            { type: "paragraph", text: "Ten minutes checking your work. Compare it with the answer or the expert's approach, and ask why at each step where you differed." },
            { type: "paragraph", text: "Five minutes on your mistake log: add today's entry and reread last week's." },
            { type: "paragraph", text: "Five minutes of recall. Close the book and rebuild one topic from memory: its mechanism, how it presents, what distinguishes it from its look-alikes and how it is treated." },
            { type: "paragraph", text: "Once a week, make the patient an emergency: chest pain, shock, a fitting pregnant woman, a child who will not drink. Those are the cases where reasoning has to happen quickly, and the ones you most want to have met before you meet them for real." },
            { type: "callout", text: "You can try this on a patient now. MediKarya's free case is a 2-year-old brought in with vomiting and watery diarrhoea: take the history in your own words, examine, order tests, rank your differential and see where your reasoning held. No account needed.", href: "/try", linkLabel: "Try a case free" },
            { type: "callout", text: "For how experienced clinicians combine pattern recognition with systematic checking, read", href: "/blog/breaking-down-diagnostic-process", linkLabel: "Breaking Down the Diagnostic Process" },
        ],
    },
    "ai-revolutionizing-medical-education": {
        title: "What AI Patient Cases Can (and Can't) Teach a Medical Student",
        category: "AI in Medicine",
        categoryColor: "bg-blue-50 text-blue-700 border-blue-100",
        date: "April 23, 2026",
        isoDate: "2026-04-23",
        author: "MediKarya Founding Team",
        readTime: "8 min read",
        wordCount: 1120,
        fullArticle: true,
        keywords: ["AI medical education", "AI patient simulation", "clinical reasoning AI", "medical student training AI", "artificial intelligence healthcare education"],
        description: "Students in India see fewer patients than the generation before them. What practising on simulated patients adds to ward time, the evidence so far, and what it cannot replace.",
        intro: "Most of what a student learns on the ward comes from seeing enough patients. Many students in India now see fewer than the generation before them, and that is where practising on simulated patients starts to help, with clear limits on what it can replace.",
        body: [
            { type: "heading", text: "The Apprenticeship Model Is Breaking Down" },
            { type: "paragraph", text: "For most of the twentieth century, medical education operated on an apprenticeship model. Students watched senior clinicians, then they assisted, and eventually they did, all on real patients, all in real time. The system worked because it had to. There was no alternative. The margin for error was managed through supervision hierarchies and the sheer volume of clinical exposure. You saw enough patients, made enough mistakes under watchful eyes, and eventually your clinical instincts became reliable." },
            { type: "paragraph", text: "The problem is that this model has been quietly eroding for decades. Patient stays are shorter. Ward rounds move faster. Several studies suggest bedside teaching has declined over time in medical schools across India and globally. Students are graduating with fewer hours of hands-on clinical decision-making than the generation before them, not because the system doesn't care, but because the clinical environment has genuinely changed. Hospitals are busier. Consultants have less time." },
            { type: "paragraph", text: "A typical example happens during ward rounds. A junior student presents a patient with chest pain and suggests myocardial infarction as the likely diagnosis. The consultant asks what else it could be. The student hesitates. Pulmonary embolism, pericarditis, reflux disease (all possible causes) come up only after prompting. That moment is where clinical reasoning is built. But it might happen only once during an entire rotation." },
            { type: "paragraph", text: "This is the gap that artificial intelligence is beginning to fill, not by replacing clinical experience, but by creating a structured practice environment that didn't previously exist." },
            { type: "heading", text: "What AI Actually Does for Medical Education" },
            { type: "paragraph", text: "The fundamental contribution of AI to medical education is the ability to create high-fidelity patient scenarios that can be practised repeatedly, independently, and without consequence. A student can sit down with a simulated 68-year-old woman presenting with breathlessness, take a history, order investigations, interpret results in sequence, and make a diagnosis and management plan, all without a supervising clinician in the room, all without the cognitive pressure of a real clinical setting, and critically, all with immediate structured feedback on where their reasoning went wrong." },
            { type: "paragraph", text: "This addresses something textbooks fundamentally cannot. A textbook presents information linearly: here is sepsis, here are the criteria, here is the management. But clinical reasoning doesn't work linearly. It works probabilistically, under uncertainty, in real time. The student who has memorised the qSOFA criteria can still fail to recognise sepsis when it walks through the door slowly, because the textbook presentation and the real presentation rarely look the same. Simulation forces the student to encounter the ambiguity, not just the answer." },
            { type: "heading", text: "Pattern Recognition in Clinical Diagnosis" },
            { type: "paragraph", text: "In diagnostic reasoning specifically, repetition is the mechanism of skill development. Pattern recognition, the ability to look at a constellation of symptoms and quickly generate an appropriate differential, is not a talent that some students have and others don't. It is a skill built through repeated exposure to presentations. Radiologists develop it over thousands of scans. Cardiologists develop it over years of auscultation. AI simulation allows a medical student to compress that exposure timeline significantly. Where a clinical rotation might expose a student to three or four cases of a particular presentation, a simulation can expose students to dozens of cases in a short time." },
            { type: "paragraph", text: "There is an important distinction to draw here between AI as a teaching tool and AI as a diagnostic tool. The public conversation about AI in medicine tends to focus on the latter: AI reading retinal scans, AI detecting malignancies in histopathology, AI predicting sepsis from vital sign trends. These are real and significant. But they are not primarily relevant to medical education. What matters educationally is AI that can model a patient, respond to clinical questions, interpret and generate realistic investigation results, and evaluate the quality of a student's clinical reasoning." },
            { type: "callout", text: "The reasoning process clinicians use to navigate diagnostic situations is discussed in more detail in our article on", href: "/blog/breaking-down-diagnostic-process", linkLabel: "Breaking Down the Diagnostic Process" },
            { type: "heading", text: "The Indian Context" },
            { type: "paragraph", text: "The Indian context adds another dimension to this. India produces tens of thousands of medical graduates annually across hundreds of medical colleges. The variation in clinical exposure between a well-resourced urban teaching hospital and a district-level medical college is enormous. A student at a premier institution in Delhi will encounter a different volume and variety of cases than a student at a college in a Tier-3 city. AI-based simulation platforms have the potential to partially bridge this gap, to provide a consistent baseline of clinical practice experience that is not dependent on the geography of your medical school." },
            { type: "heading", text: "The Evidence and Its Limits" },
            { type: "paragraph", text: "The evidence base is still maturing. Studies on simulation-based medical education consistently show improvements in clinical confidence and procedural skill. The data specifically on AI-driven diagnostic reasoning platforms is more limited, largely because the platforms themselves are relatively new. But the foundational research on deliberate practice, the idea that skills grow through effortful practice with feedback rather than passive experience, strongly supports the simulation model." },
            { type: "paragraph", text: "There are legitimate concerns worth acknowledging. Simulation cannot replicate the emotional dimension of clinical medicine: the patient who is frightened, the family who is asking questions the clinician doesn't know how to answer, the ethical complexity of real decisions. The goal is not to produce doctors who have only simulated. The goal is to produce doctors who have practised the reasoning component of clinical decisions enough times that when they step into those real and emotionally complex situations, the cognitive load of the diagnostic process is reduced." },
            { type: "paragraph", text: "For medical students in India right now, the practical implication is this: the clinical exposure you get in your rotations is valuable and irreplaceable. But it is also variable, unpredictable, and insufficient on its own. The students who will perform best in clinical settings are likely to be those who supplement their rotations with deliberate diagnostic practice, who treat simulation not as a substitute for the ward, but as the preparation that makes their ward time more effective." },
            { type: "callout", text: "This is also why simulation-based training environments are increasingly being used to give students structured practice before encountering these situations on real wards.", href: "/blog/why-medical-students-need-simulation", linkLabel: "Why Medical Students Need Simulation Training" },
        ],
    },
    "feynman-technique-clinical-reasoning": {
        title: "The Feynman Technique for Clinical Reasoning",
        category: "Study Tips",
        categoryColor: "bg-emerald-50 text-emerald-700 border-emerald-100",
        date: "April 20, 2026",
        isoDate: "2026-04-20",
        author: "MediKarya Founding Team",
        readTime: "7 min read",
        wordCount: 930,
        fullArticle: true,
        keywords: ["Feynman technique medical students", "clinical reasoning study tips", "how to learn clinical medicine", "medical student study methods"],
        description: "Explain a disease in plain words and the gaps in your understanding show up fast. How to use the Feynman technique to learn clinical medicine and on your rotations.",
        intro: "Nobel physicist Richard Feynman had a deceptively simple rule for understanding anything deeply: if you can't explain it to a child, you don't understand it yet. This principle translates remarkably well into clinical medicine.",
        body: [
            { type: "heading", text: "Using the Feynman Technique to Learn Clinical Medicine" },
            { type: "paragraph", text: "Feynman was famous not just for his physics but for his ability to explain it. He believed, and demonstrated repeatedly, that the ability to explain something simply was not a dumbed-down version of understanding. It was the truest test of it. Complexity is easy to hide behind jargon. Genuine understanding has nowhere to hide when you try to explain it plainly." },
            { type: "paragraph", text: "The technique itself has four steps. First, choose a concept you want to understand. Second, explain it in simple language as if you were teaching it to someone with no background in the subject. Third, identify the gaps: the places where your explanation becomes vague, where you reach for a term you can't define, where you say something like 'and then the mechanism sort of...' and trail off. Fourth, go back to the source, fill those gaps, and repeat the explanation. The cycle continues until the explanation is complete, clear, and gap-free." },
            { type: "paragraph", text: "Applied to clinical medicine, this becomes a genuinely powerful tool, and also reveals how much medical education encourages the appearance of understanding over the real thing." },
            { type: "heading", text: "Where the Gaps Appear" },
            { type: "paragraph", text: "Take a concept that most third-year medical students can confidently name: the renin-angiotensin-aldosterone system. Ask a student to explain it and you will typically get a fluent recitation of the pathway: renin cleaves angiotensinogen to angiotensin I, ACE converts it to angiotensin II, which causes vasoconstriction and stimulates aldosterone release, which causes sodium and water retention. Accurate. But now ask them to explain, simply, why this matters clinically. Why does blocking ACE help a patient with heart failure? Why does a patient on an ACE inhibitor develop a dry cough? Why does aldosterone matter in a patient who is already fluid-overloaded?" },
            { type: "paragraph", text: "This is where the gaps appear. The pathway is memorised; the clinical logic is not. And the Feynman technique is precisely designed to expose this. When you try to explain to a non-medical friend why a heart failure patient's leg is swelling, you cannot resort to 'due to sodium and water retention secondary to RAAS activation.' You have to say something like: 'The heart isn't pumping well, so the kidney thinks the body is low on blood and tries to hold on to more fluid, but because the heart still can't handle it, the fluid leaks out into the legs instead.' That explanation demonstrates something the jargon version doesn't: you understand the cause-and-effect chain." },
            { type: "paragraph", text: "Now try sepsis. Can you explain simply why a patient with an infection develops low blood pressure? Most students can say 'due to vasodilation from cytokine release.' But can they explain what that actually means physically: why the blood vessels widen, what happens to blood distribution when they do, why the heart then has to work harder, and why at some point it can't compensate? The gap between being able to name the mechanism and being able to explain it is where clinical misunderstanding lives." },
            { type: "heading", text: "Using It in Clinical Rotations" },
            { type: "paragraph", text: "A common example occurs when students present electrolyte abnormalities during rounds. A student might say, 'The patient has hypokalemia due to diuretics.' The statement is correct but incomplete. If asked to explain it simply, the reasoning might become clearer: the diuretic causes the kidney to lose potassium in urine, and if the loss exceeds intake, blood potassium falls. Explaining it this way forces the student to connect physiology to the clinical finding rather than reciting a memorised association." },
            { type: "paragraph", text: "There is a practical way to use this technique during your clinical rotations. At the end of each ward day, pick one diagnosis from the patient list, ideally a case you weren't fully sure about, or a condition you had to look up. Write down, in plain language, what is wrong with that patient, why it is wrong, and what the treatment is trying to achieve. Don't use medical terms unless you can also explain what they mean. The writing discipline is important here: it is much harder to hide a gap in a written explanation than in a mental one. We skip over gaps in our heads constantly. On paper they become visible." },
            { type: "paragraph", text: "Medical students often underuse writing as a learning tool. Note-taking during lectures is passive. What the Feynman technique requires is active construction, generating your own explanation rather than receiving someone else's. The cognitive science research on this is consistent: generating information is significantly more effective for retention than receiving it. Every time you explain something in your own words, you are doing more learning than reading the same passage twice." },
            { type: "heading", text: "Finding the Black Boxes" },
            { type: "paragraph", text: "The technique also reveals something useful about the medical curriculum: some concepts are explained deeply in medical education, and some are essentially given to students as black boxes. The citric acid cycle is taught in detail but rarely connected to why a patient in septic shock becomes lactic acidotic. Drug mechanisms are given without the underlying receptor pharmacology that explains why. The Feynman technique consistently exposes these black boxes: the places where medical education handed you a label rather than an explanation." },
            { type: "paragraph", text: "There is a humility component to this worth naming. Feynman was comfortable saying 'I don't know.' The student who recognises a gap in their understanding is in a better position than the student who doesn't know there is one. The Feynman technique is, at its core, a systematic method for finding the things you don't know you don't know, and in clinical reasoning, those are precisely the things that cause diagnostic errors." },
            { type: "paragraph", text: "Use this technique before your exams, but more importantly use it before your ward rounds. The doctor who has genuinely understood why their patient's potassium is low, not just that it is a known complication of their diuretic, is the doctor who will catch it when it happens and know what to do. Understanding, not recall, is what medicine eventually runs on." },
            { type: "callout", text: "The structured reasoning frameworks clinicians use during diagnosis are explored further in", href: "/blog/breaking-down-diagnostic-process", linkLabel: "Breaking Down the Diagnostic Process" },
        ],
    },
    "sepsis-case-based-approach": {
        title: "Understanding Sepsis: A Case-Based Approach",
        category: "Clinical Reasoning",
        categoryColor: "bg-red-50 text-red-700 border-red-100",
        date: "April 18, 2026",
        isoDate: "2026-04-18",
        updatedIsoDate: "2026-10-31",
        author: "MediKarya Founding Team",
        readTime: "10 min read",
        wordCount: 980,
        fullArticle: true,
        keywords: ["sepsis case study medical students", "sepsis clinical reasoning", "sepsis MBBS case based learning", "sepsis diagnosis practice"],
        description: "Early sepsis is easy to miss and costly to miss. A worked case for medical students: why it gets missed, what qSOFA and lactate can and cannot tell you, and how to work the patient up.",
        intro: "Sepsis was linked to an estimated 11 million deaths worldwide in 2017, about one in five of all deaths, and it remains one of medicine's most time-critical diagnoses. The challenge is that it often presents subtly, and by the time it looks obvious, the window for intervention can be closing.",
        body: [
            { type: "heading", text: "The Case" },
            { type: "paragraph", text: "A 68-year-old woman is brought to the emergency department by her daughter. The presenting complaint, as written in the triage notes, is 'confusion and not feeling well for two days.' Her daughter says she has been more forgetful than usual, has not eaten much, and had a mild fever the previous night that seemed to settle. On examination, she is alert but slightly disoriented to time. Her temperature is 38.1°C. Heart rate is 102. Blood pressure is 108/70. Respiratory rate is 22. She has been incontinent of urine twice today, which is not her baseline." },
            { type: "paragraph", text: "This is sepsis until proven otherwise. But it doesn't look like the textbook picture. There are no rigors, no crashing blood pressure, no obvious source of infection screaming at you. She is not pale and sweating. She could easily be triaged as a confused elderly patient for further assessment, with the urgency dialled down by the absence of dramatic clinical signs." },
            { type: "heading", text: "Why Early Sepsis Is Missed" },
            { type: "paragraph", text: "This is the core clinical problem with sepsis. The textbook presentation (high fever, rigors, an obvious source, florid haemodynamic instability) is the late presentation. By the time the BP is 80/40, you have already lost time that could have been used more effectively. The early presentation is often exactly this: a slightly confused elderly patient, a subtle tachycardia, a borderline temperature, a respiratory rate that is just a bit too fast." },
            { type: "paragraph", text: "The Sepsis-3 definition, which replaced SIRS criteria in 2016, defines sepsis as life-threatening organ dysfunction caused by a dysregulated host response to infection. This is conceptually important: sepsis is not just infection plus fever. It is infection producing a systemic response that is causing organs to malfunction. In our case, the confusion is not just 'she's 68 and a bit confused'. It is brain that is not functioning normally, and the question is why." },
            { type: "heading", text: "Using qSOFA and Lactate" },
            { type: "paragraph", text: "The qSOFA criteria are a quick bedside prompt: respiratory rate ≥22, altered mentation, systolic BP ≤100. Our patient meets two of three. That is not a diagnosis, but it is a signal to take seriously. It is also not a screening test to rely on alone: qSOFA misses many patients with sepsis, and the Surviving Sepsis Campaign's 2021 guidelines recommend against using it as the single screening tool, in favour of scores such as NEWS or SIRS used alongside clinical judgement. The full SOFA score measures organ dysfunction more completely and needs blood tests and a blood gas: platelets, bilirubin, creatinine, and oxygenation, together with the blood pressure and conscious level. Lactate is not part of SOFA, but it is the other test that matters here." },
            { type: "paragraph", text: "Lactate is where the physiology becomes important. In sepsis, inadequate tissue perfusion, even when the blood pressure is still technically maintained, leads to anaerobic metabolism and lactate production. A lactate above 2 mmol/L suggests tissue hypoperfusion even when haemodynamics appear stable. Under the Sepsis-3 definitions, septic shock is sepsis that needs vasopressors to keep the mean arterial pressure at 65 mmHg or more, with a lactate above 2 mmol/L despite adequate fluid resuscitation. This is why blood pressure alone is a misleading guide. A patient can be compensating, maintaining BP through tachycardia and peripheral vasoconstriction, while their tissues are already hypoperfused." },
            { type: "heading", text: "Working the Case" },
            { type: "paragraph", text: "At this stage, the team faces a familiar emergency department dilemma. The patient does not look critically ill yet. Starting broad-spectrum antibiotics early may feel aggressive. Waiting for more confirmation risks losing valuable time. Many missed sepsis cases happen in exactly this grey zone where the presentation is subtle and the instinct to confirm before treating introduces dangerous delay." },
            { type: "paragraph", text: "Back to the case. Blood cultures are drawn before antibiotics. This is important, but should not delay antibiotics significantly. Urine is sent for microscopy and culture; new incontinence with confusion makes the urinary tract a likely source, though the others still have to be looked for. A chest X-ray is ordered to exclude pneumonia. Basic bloods are taken, including a venous gas for lactate." },
            { type: "paragraph", text: "The lactate comes back at 2.8 mmol/L. Creatinine is 142 (her baseline from an old result in the notes is 88). White cell count is 18.4 with a neutrophilia. CRP is 187. Urine microscopy shows plenty of white cells and organisms, and the culture is on its way. (A urine dipstick on its own would not settle it: at her age many people have bacteria in the urine without infection, which is why UK guidance advises against diagnosing a urine infection from a dipstick in people over 65.) With no other source on examination or chest X-ray, this is sepsis, most likely from the urinary tract, with early acute kidney injury. The management follows the Sepsis Six: tell a senior clinician; give oxygen if needed to reach the target saturations; take blood cultures and bloods including a lactate; give IV antibiotics within the hour; give IV fluids; and monitor closely, including urine output (which may need a catheter) and a repeat lactate." },
            { type: "heading", text: "What Case-Based Learning Teaches" },
            { type: "paragraph", text: "What case-based learning teaches you that the textbook cannot is the texture of the decision-making. The textbook gives you sepsis criteria. A case forces you to apply them to a patient who doesn't announce her diagnosis. You have to generate the question 'could this be sepsis?' from a presentation that doesn't obviously look like sepsis. You have to know that confusion in an elderly patient is an early sign of septic encephalopathy. You have to recognise that a heart rate of 102 and a RR of 22 are not normal, even if they don't look dramatic." },
            { type: "paragraph", text: "The learning objective here is not just knowing the qSOFA criteria. It is developing the clinical vigilance to flag the patient who meets them without realising they do. That vigilance is only built through repeated exposure to cases like this one. Not the textbook version where the diagnosis is named at the top of the page. Cases where you encounter the patient first and have to work out what is happening, which is, of course, exactly what medicine is." },
            { type: "paragraph", text: "For every hour that appropriate antibiotics are delayed in sepsis, the risk of dying rises. In a landmark study of patients in septic shock, survival fell by about 7.6% for each hour of delay after low blood pressure began (Kumar and colleagues, 2006). A later study of about 50,000 patients with sepsis found the odds of death rose by about 4% for each hour antibiotics were delayed (Seymour and colleagues, 2017). The size of the effect varies between studies; its direction does not. This is why the urgency matters and why the ability to recognise early sepsis, not just obvious sepsis, is one of the highest-value clinical skills a junior doctor can develop. Simulate it. Practice the recognition. Build the instinct before it counts." },
            { type: "callout", text: "This type of decision-making illustrates the diagnostic frameworks explored in", href: "/blog/breaking-down-diagnostic-process", linkLabel: "Breaking Down the Diagnostic Process" },
        ],
    },
    "why-medical-students-need-simulation": {
        title: "Why Medical Students Need Simulation Training",
        category: "Medical Education",
        categoryColor: "bg-purple-50 text-purple-700 border-purple-100",
        date: "April 16, 2026",
        isoDate: "2026-04-16",
        updatedIsoDate: "2026-10-31",
        author: "MediKarya Founding Team",
        readTime: "7 min read",
        wordCount: 870,
        fullArticle: true,
        keywords: ["medical simulation training", "why simulation for medical students", "MBBS simulation learning", "patient simulation MBBS India", "clinical simulation benefits"],
        description: "The step from classroom to clinic is steep. Why medical students need simulation practice, what aviation learned about it, and how diagnostic simulation differs from procedural.",
        intro: "The transition from classroom to clinic is one of the steepest learning curves in any profession. Simulation doesn't eliminate that curve, but it gives you essential practice before the stakes are real.",
        body: [
            { type: "heading", text: "The Gap Between Knowing and Doing" },
            { type: "paragraph", text: "Every medical student knows the anxiety of their first clinical encounter. You have studied pharmacology, pathophysiology, and clinical examination for years. Then you walk into a patient's room and realise that real patients don't present like textbook cases, don't stay still, and don't wait for you to remember the right question. The knowledge that felt solid in a lecture hall develops sudden gaps under the pressure of an actual clinical interaction." },
            { type: "paragraph", text: "This gap, between knowing medicine and doing medicine, is the central problem that simulation training is designed to address. It is not a new problem. It is arguably the oldest problem in medical education. But it has become more acute as the conditions that historically helped bridge it have changed." },
            { type: "heading", text: "The Apprenticeship Model Is No Longer Enough" },
            { type: "paragraph", text: "Until recently, the apprenticeship model worked adequately because clinical exposure was frequent, supervised, and extended. Students spent long hours on wards. Senior clinicians had time to teach at the bedside. The volume of hands-on experience compensated for the absence of any structured practice environment. But that model has been eroding steadily for decades and is now functionally broken in many settings. Patient stays are shorter, ward rounds move faster, consultants are busier, and medical schools are larger. Students observe more and do less." },
            { type: "heading", text: "What Aviation Figured Out" },
            { type: "paragraph", text: "Aviation understood this problem long before medicine did. The aircraft simulator exists precisely because you cannot learn to manage an engine failure by experiencing engine failures. The cost of learning through the real event is too high. Pilots are deliberately exposed to every failure mode, in a controlled environment, repeatedly, with instructors watching and debrief afterwards, before they are ever entrusted with a real aircraft. Nuclear power operators, military personnel, and emergency responders all train the same way. Medicine has been the outlier." },
            { type: "paragraph", text: "The resistance has partly been cultural. There is a long tradition in medicine of viewing difficult real-world experiences as the training itself, of 'learning by doing' in the most literal sense, on real patients, in real time. This has produced generations of competent doctors. But it has also produced an enormous amount of silent learning-by-failure that patients absorb without consent." },
            { type: "heading", text: "A Standardised Practice Environment" },
            { type: "paragraph", text: "Simulation offers something medicine has never previously had: a standardised, repeatable practice environment. Every student works through the same chief complaint, the same decision points, and receives structured feedback on the same clinical reasoning steps. A student at a district medical college in a Tier-3 city can work through the same STEMI presentation, one that deteriorates in real time based on how it's managed, as a student at a major urban teaching hospital. The simulation is consistent in a way that clinical exposure simply cannot be." },
            { type: "paragraph", text: "The evidence base for simulation-based medical education is now substantial. Systematic reviews show that simulation training improves knowledge, skills and clinical confidence, with the strongest evidence for procedural skills; the evidence for diagnostic reasoning specifically is smaller but growing. The mechanism is well understood: deliberate practice (effortful, focused repetition with immediate feedback) is the primary driver of skill development in complex domains." },
            { type: "heading", text: "Procedural vs. Diagnostic Simulation" },
            { type: "paragraph", text: "There is an important distinction to draw here between high-fidelity procedural simulation (manikins for intubation, central line insertion, resuscitation) and the newer category of diagnostic reasoning simulation, where AI drives a patient encounter rather than a physical model. Procedural simulation has been used for years and is well established. Diagnostic reasoning simulation is newer, and more relevant to the majority of clinical decisions a doctor makes. Most of medicine is not procedures. It is conversations, reasoning, interpretation, and judgement." },
            { type: "paragraph", text: "Consider a student encountering their first patient with diabetic ketoacidosis. In textbooks, the management appears straightforward: fluids, insulin, electrolyte monitoring. In practice, the first encounter can be disorienting. The patient is vomiting, breathing rapidly, and laboratory results arrive at different times. The student must prioritise, reassess, and adjust as new information comes in. Simulation allows students to encounter this scenario repeatedly, and make the difficult sequencing decisions, before facing it in a real clinical setting." },
            { type: "paragraph", text: "Simulation is not a substitute for your clinical placements. You still need real patients, real teams, real uncertainty, and real consequences. But you show up to those placements having already practised the reasoning. You have already encountered a patient who looked vaguely unwell and turned out to be in early septic shock. You have already ordered the wrong investigation first and seen why that mattered. The cognitive patterns are already forming. When the real version appears in front of you, you are not encountering it for the first time." },
            { type: "paragraph", text: "That is what simulation training gives you. Not certainty, which clinical medicine never gives you, but a head start on the pattern recognition and decision-making habits that take years to develop through clinical exposure alone. Given the state of medical training, that head start is not a luxury. It is increasingly a necessity." },
            { type: "callout", text: "We explore a practical clinical scenario of this kind in our", href: "/blog/sepsis-case-based-approach", linkLabel: "Sepsis Case-Based Approach article" },
        ],
    },
    "breaking-down-diagnostic-process": {
        title: "Breaking Down the Diagnostic Process",
        category: "Clinical Reasoning",
        categoryColor: "bg-red-50 text-red-700 border-red-100",
        date: "April 14, 2026",
        isoDate: "2026-04-14",
        author: "MediKarya Founding Team",
        readTime: "9 min read",
        wordCount: 1050,
        fullArticle: true,
        keywords: ["diagnostic process medical students", "clinical reasoning frameworks", "differential diagnosis practice", "System 1 System 2 clinical reasoning", "how doctors diagnose"],
        description: "How experienced clinicians reach a diagnosis: pattern recognition, systematic frameworks and calibrated uncertainty, where diagnostic errors come from, and a framework students can use.",
        intro: "How do experienced clinicians arrive at a diagnosis so quickly? The answer usually isn't encyclopaedic knowledge. It's a combination of pattern recognition, systematic frameworks, and calibrated uncertainty that takes years to develop. Here's how it works.",
        body: [
            { type: "heading", text: "System 1: The Expert's Fast Lane" },
            { type: "paragraph", text: "Watch a senior clinician walk into a room. Within the first sixty seconds, before they have asked a single question, they have already formed a probabilistic impression. They have noticed the patient's colour, their posture, the effort behind their breathing, the way they hold themselves in the bed. By the time they sit down, they are not starting from zero. They have already started narrowing." },
            { type: "paragraph", text: "This is not intuition in any mystical sense. It is pattern recognition: the product of thousands of previous patient encounters compressed into near-instantaneous appraisal. Cognitive scientists call it System 1 thinking: fast, automatic, operating below the level of conscious analysis. It is the mechanism by which the experienced GP looks at a rash and immediately knows it is not urgent, or the emergency physician glances at a patient and immediately escalates." },
            { type: "heading", text: "Where Diagnostic Errors Come From" },
            { type: "paragraph", text: "But System 1 is also where most diagnostic errors originate. The same speed that makes expert pattern recognition powerful makes it vulnerable to bias. Anchoring bias (fixating on the first diagnosis that comes to mind and filtering everything after it through that) is one of the most consistent findings in diagnostic error research. Premature closure, settling on a diagnosis before the evidence is fully assembled, is another. Both are System 1 failures: the pattern recognition fires correctly, but the analytical checking process fails to engage." },
            { type: "paragraph", text: "System 2 thinking is the corrective. It is slow, deliberate, and exhausting to sustain, which is part of why clinicians under cognitive load (tired, in a busy department, managing multiple patients) are more prone to diagnostic error. System 2 is the process of explicitly asking: What else could this be? Have I explained all the findings? Is there a red flag I have discounted? Expert diagnosticians do not just have better pattern recognition than novices. They have better calibration between the two systems. They know when to trust the fast response and when to slow down." },
            { type: "heading", text: "A Framework for Students" },
            { type: "paragraph", text: "For medical students, understanding this framework has a direct practical application. At your stage, System 1 is underdeveloped: you have not seen enough patients for reliable pattern recognition to form. This is not a failing; it is simply where you are in the learning trajectory. What that means is that you need to rely more heavily on System 2, not because experienced clinicians don't use it, but because you don't yet have the System 1 library to fall back on." },
            { type: "paragraph", text: "The structured approach most clinical educators recommend involves three sequential layers. The first is the problem representation: a concise one or two sentence summary of what the patient's core clinical problem is, stripped of diagnosis-specific language. Not 'patient with possible PE' but 'a 34-year-old woman with sudden onset pleuritic chest pain and dyspnoea, three days after a long-haul flight, with no prior cardiac history.' The problem representation forces you to organise what you actually know before you start generating hypotheses." },
            { type: "paragraph", text: "The second layer is the differential diagnosis. A common mistake at this stage is generating a differential that is too narrow, anchored on the most dramatic diagnosis, or biased by recent exposure. A useful discipline is to generate differentials by pathological category (vascular, infective, neoplastic, inflammatory, structural, metabolic) rather than by symptom pattern alone. This kind of illness script approach is more systematic and less susceptible to anchoring." },
            { type: "paragraph", text: "The third layer is targeted narrowing: using history, examination, and investigations to systematically raise or lower the probability of items on your differential. The key word is targeted. Ordering every investigation because you're uncertain is not diagnostic reasoning. It is diagnostic avoidance. Good clinical reasoning involves identifying which single piece of information would most change your probability estimates, and pursuing that first." },
            { type: "heading", text: "How to Think About Investigations" },
            { type: "paragraph", text: "Investigations deserve particular attention as a source of student error. There is a tendency, especially early in clinical training, to treat investigations as diagnostic answers rather than probabilistic updates. A D-dimer that comes back elevated does not diagnose PE. A chest X-ray that appears normal does not exclude dissection. Every investigation has a sensitivity, a specificity, and a pre-test probability context that determines how to interpret the result. Learning to think about investigations this way, as evidence that shifts probability rather than as binary confirmations, is one of the more important conceptual transitions in clinical training." },
            { type: "heading", text: "Why Simulation Accelerates This" },
            { type: "paragraph", text: "A common example in teaching hospitals involves patients presenting with shortness of breath. A student might immediately suspect pneumonia because they saw a similar case earlier that week. A more systematic approach would consider multiple categories: pulmonary embolism, heart failure, asthma, pneumothorax, infection, and metabolic causes such as acidosis. Generating differentials by category reduces the risk of anchoring on the first diagnosis that comes to mind." },
            { type: "paragraph", text: "The reason simulation accelerates this development is that it compresses the feedback loop. In real clinical practice, you might make a diagnostic decision and not know whether it was right for days. The outcome feedback is delayed, partial, and often lost entirely as patients are discharged. Simulation gives you immediate, structured feedback on every decision point, which means you can run the same diagnostic scenario multiple times, take different paths, and see where the reasoning breaks down." },
            { type: "paragraph", text: "Diagnostic reasoning is not a talent. It is a skill. Like any skill, it is built through effortful practice with feedback, not through passive exposure. The clinicians who diagnose well are not those who happened to be born with a gift for pattern recognition. They are those who have seen enough, reflected enough, and been corrected enough that the patterns are now deeply embedded. Simulation creates more of those correction cycles, earlier in training, than any clinical environment alone currently can." },
            { type: "callout", text: "The early recognition of sepsis relies heavily on this type of structured category-based thinking. See our", href: "/blog/sepsis-case-based-approach", linkLabel: "Sepsis Case-Based Approach article" },
        ],
    },
    "future-ai-assisted-diagnosis": {
        title: "AI in Medical Diagnosis: Uses, Limits and the Doctor's Role",
        category: "AI in Medicine",
        categoryColor: "bg-blue-50 text-blue-700 border-blue-100",
        date: "April 12, 2026",
        isoDate: "2026-04-12",
        updatedIsoDate: "2026-10-06",
        author: "MediKarya Founding Team",
        readTime: "7 min read",
        wordCount: 900,
        fullArticle: true,
        keywords: ["AI in medical diagnosis", "AI assisted diagnosis", "AI diagnosis examples", "limitations of AI in diagnosis", "AI in healthcare India", "AI clinical decision support"],
        description: "Where AI already helps diagnose disease (eye screening, chest X-rays, ECGs, skin lesions), where it goes wrong, and the clinical judgement that still has to come from the doctor.",
        intro: "AI is already part of how some diseases are diagnosed. It screens retinal photographs, reads chest X-rays and flags abnormal ECGs. It is also wrong in predictable ways. Here is what it does well, where it fails, and what that leaves for the doctor.",
        body: [
            { type: "heading", text: "Where AI Is Already Used in Diagnosis" },
            { type: "paragraph", text: "The clearest successes are in narrow tasks built on images or signals, where a large set of labelled examples exists. In 2018 the US FDA authorised IDx-DR, a system that screens retinal photographs for diabetic retinopathy without a specialist reading the images first. In chest radiology, AI tools that flag abnormal chest X-rays are used in tuberculosis screening programmes, including in India, where they help decide who needs a sputum test when no radiologist is available. Cardiology has algorithms that read an ordinary 12-lead ECG and estimate the chance of a weak heart muscle. Dermatology tools classify photographs of skin lesions, and radiology software flags possible pulmonary emboli and brain bleeds on CT so the most urgent scans are read first." },
            { type: "paragraph", text: "What these have in common is that the AI answers one well-defined question about one kind of input. None of them takes a history, examines a patient or weighs a result against everything else known about the person in front of you." },
            { type: "heading", text: "Where AI Diagnosis Goes Wrong" },
            { type: "paragraph", text: "The failures are as instructive as the successes. A widely used hospital sepsis-prediction model, when tested independently on patients at a US health system, missed many of the patients who developed sepsis and raised alerts on many who did not, performing far worse than its developers had reported. The model had been built and tested in conditions that did not match the hospitals using it." },
            { type: "paragraph", text: "That is the general pattern. An algorithm trained on one population, scanner or hospital can lose accuracy on another, a problem called dataset shift. Dermatology models trained mostly on lighter skin perform worse on darker skin. A model can latch onto a shortcut, such as a marker on the image or the type of X-ray machine used in sicker patients, instead of the disease itself. And because the output arrives as a confident number or a highlighted box, these errors are easy to miss." },
            { type: "heading", text: "What This Means for Medical Students" },
            { type: "paragraph", text: "Imagine a clinician reviewing a chest CT scan flagged by an AI system for a possible pulmonary embolism. The AI highlights a suspicious region in the pulmonary artery. The radiologist still reviews the image independently, checks the patient's symptoms and risk factors, and decides whether the finding truly represents a clot or an artifact. The AI speeds up detection, but the clinical judgement remains human. That judgement, knowing which AI alerts to act on and which to question, is a skill that needs to be trained explicitly." },
            { type: "paragraph", text: "For medical students, the important implication is this: the baseline competency expected of a doctor is rising. Recognising the pattern is increasingly something a machine can help with. What differentiates clinicians will be clinical judgement under uncertainty, communication, and the ability to work with AI decision-support tools without becoming dependent on them." },
            { type: "heading", text: "Calibrated Scepticism" },
            { type: "paragraph", text: "The critical skill for the next generation of doctors is calibrated scepticism of AI output. An AI that is 95% accurate will be wrong 1 in 20 times. Knowing when you are in that 5%, recognising when the algorithm's confidence is misplaced, requires the same clinical reasoning skills that have always defined good medicine: a pre-test probability, a differential, and the habit of asking whether a result fits the patient." },
            { type: "paragraph", text: "Those skills come from working through patients and getting feedback on your reasoning, not from reading about AI. The doctors best positioned for this future are not those who fear AI, nor those who trust it uncritically. They are those who can reason through a case well enough to notice when the machine has not." },
            { type: "callout", text: "This is why training in clinical reasoning frameworks remains essential even as AI tools become more common. See", href: "/blog/breaking-down-diagnostic-process", linkLabel: "Breaking Down the Diagnostic Process" },
        ],
    },
}


/** The day an article last changed: its sitemap lastmod and its dateModified. */
export function articleLastModified(a: Article): string {
    return a.updatedIsoDate ?? a.isoDate
}
