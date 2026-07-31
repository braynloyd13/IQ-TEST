const TOTAL_TIME = 60 * 60;
let currentIndex = 0;
let answers = Array(questions.length).fill(null);
let flagged = new Set();
let secondsLeft = TOTAL_TIME;
let timerInterval = null;
let startTimestamp = null;
let submitted = false;

const $ = id => document.getElementById(id);
const screens = ["welcomeScreen","examScreen","resultScreen","reviewScreen"];

function showScreen(id){
  screens.forEach(s => $(s).classList.toggle("hidden", s !== id));
  window.scrollTo({top:0,behavior:"smooth"});
}

function getRetakes(){
  return Number(localStorage.getItem("tmax_iq_retakes") || 0);
}
function updateRetakes(){
  $("retakeCount").textContent = getRetakes();
}
updateRetakes();

$("candidateForm").addEventListener("submit", e=>{
  e.preventDefault();
  startExam();
});

function startExam(){
  currentIndex = 0;
  answers = Array(questions.length).fill(null);
  flagged = new Set();
  secondsLeft = TOTAL_TIME;
  submitted = false;
  startTimestamp = Date.now();
  buildNavigator();
  renderQuestion();
  showScreen("examScreen");
  clearInterval(timerInterval);
  timerInterval = setInterval(tickTimer,1000);
  tickTimer();
}

function tickTimer(){
  const min = Math.floor(secondsLeft/60).toString().padStart(2,"0");
  const sec = (secondsLeft%60).toString().padStart(2,"0");
  $("timer").textContent = `${min}:${sec}`;
  if(secondsLeft <= 300) $("timer").style.color = "#ffb0a8";
  if(secondsLeft <= 0){
    clearInterval(timerInterval);
    submitExam(true);
    return;
  }
  secondsLeft--;
}

function buildNavigator(){
  const grid = $("questionGrid");
  grid.innerHTML = "";
  questions.forEach((_,i)=>{
    const btn = document.createElement("button");
    btn.textContent = i+1;
    btn.addEventListener("click",()=>{currentIndex=i;renderQuestion();});
    grid.appendChild(btn);
  });
}

function refreshNavigator(){
  [...$("questionGrid").children].forEach((btn,i)=>{
    btn.className = "";
    if(answers[i] !== null) btn.classList.add("answered");
    if(flagged.has(i)) btn.classList.add("flagged");
    if(i === currentIndex) btn.classList.add("current");
  });
  $("answeredCount").textContent = `${answers.filter(a=>a!==null).length}/${questions.length}`;
}

function renderQuestion(){
  const q = questions[currentIndex];
  $("categoryBadge").textContent = q.category;
  $("questionNumber").textContent = `Question ${currentIndex+1} of ${questions.length}`;
  $("questionText").textContent = q.question;
  $("progressBar").style.width = `${((currentIndex+1)/questions.length)*100}%`;
  $("prevBtn").disabled = currentIndex === 0;
  $("nextBtn").textContent = currentIndex === questions.length-1 ? "Finish" : "Next";
  $("flagBtn").classList.toggle("active",flagged.has(currentIndex));
  $("flagBtn").textContent = flagged.has(currentIndex) ? "★ Flagged" : "☆ Flag Question";

  const visual = $("visualArea");
  if(q.visual){
    visual.textContent = q.visual;
    visual.classList.remove("hidden");
  } else {
    visual.classList.add("hidden");
    visual.textContent = "";
  }

  const choices = $("choices");
  choices.innerHTML = "";
  q.choices.forEach((choice,i)=>{
    const btn = document.createElement("button");
    btn.className = "choice" + (answers[currentIndex]===i ? " selected" : "");
    btn.innerHTML = `<span class="choice-letter">${String.fromCharCode(65+i)}</span><span>${choice}</span>`;
    btn.addEventListener("click",()=>{
      answers[currentIndex]=i;
      renderQuestion();
    });
    choices.appendChild(btn);
  });
  refreshNavigator();
}

$("prevBtn").addEventListener("click",()=>{
  if(currentIndex>0){currentIndex--;renderQuestion();}
});
$("nextBtn").addEventListener("click",()=>{
  if(currentIndex<questions.length-1){currentIndex++;renderQuestion();}
  else openSubmitModal();
});
$("clearBtn").addEventListener("click",()=>{
  answers[currentIndex]=null;renderQuestion();
});
$("flagBtn").addEventListener("click",()=>{
  flagged.has(currentIndex)?flagged.delete(currentIndex):flagged.add(currentIndex);
  renderQuestion();
});
$("submitExamBtn").addEventListener("click",openSubmitModal);

function openSubmitModal(){
  const unanswered = answers.filter(a=>a===null).length;
  $("modalMessage").textContent = unanswered
    ? `You still have ${unanswered} unanswered question${unanswered===1?"":"s"}. You may continue or submit now.`
    : "All questions are answered. Please confirm your submission.";
  $("confirmModal").classList.remove("hidden");
}
$("cancelSubmitBtn").addEventListener("click",()=>$("confirmModal").classList.add("hidden"));
$("confirmSubmitBtn").addEventListener("click",()=>{
  $("confirmModal").classList.add("hidden");
  submitExam(false);
});

function submitExam(auto){
  if(submitted) return;
  submitted = true;
  clearInterval(timerInterval);
  const correct = questions.reduce((sum,q,i)=>sum+(answers[i]===q.answer?1:0),0);
  const unanswered = answers.filter(a=>a===null).length;
  const incorrect = questions.length-correct-unanswered;
  const pct = Math.round(correct/questions.length*100);
  const elapsed = Math.min(TOTAL_TIME, Math.floor((Date.now()-startTimestamp)/1000));
  const mins = Math.floor(elapsed/60).toString().padStart(2,"0");
  const secs = (elapsed%60).toString().padStart(2,"0");

  $("resultName").textContent = `${$("candidateName").value}'s Result`;
  $("scorePercent").textContent = `${pct}%`;
  $("scoreRaw").textContent = `${correct} / ${questions.length}`;
  $("correctMetric").textContent = correct;
  $("incorrectMetric").textContent = incorrect;
  $("unansweredMetric").textContent = unanswered;
  $("timeUsedMetric").textContent = `${mins}:${secs}`;

  let label, message;
  if(pct>=90){label="Exceptional";message="Demonstrates outstanding cognitive reasoning and problem-solving performance.";}
  else if(pct>=80){label="Very Strong";message="Demonstrates strong reasoning ability across most assessment categories.";}
  else if(pct>=70){label="Above Average";message="Shows good analytical ability with some areas available for improvement.";}
  else if(pct>=60){label="Average";message="Shows adequate general reasoning, with development recommended in weaker categories.";}
  else if(pct>=50){label="Developing";message="Shows basic reasoning ability but would benefit from targeted cognitive practice.";}
  else {label="Needs Improvement";message="Further development is recommended before using this result for role-related decisions.";}
  if(auto) message = "Time expired. " + message;
  $("performanceLabel").textContent = label;
  $("performanceMessage").textContent = message;

  // Internal screening estimate only; not a standardized psychometric IQ score.
  const iqScore = Math.max(55, Math.min(145, Math.round(55 + (pct * 0.9))));
  let iqRange;
  if(iqScore >= 130) iqRange = "130–145 · Very Superior";
  else if(iqScore >= 120) iqRange = "120–129 · Superior";
  else if(iqScore >= 110) iqRange = "110–119 · High Average";
  else if(iqScore >= 90) iqRange = "90–109 · Average";
  else if(iqScore >= 80) iqRange = "80–89 · Low Average";
  else if(iqScore >= 70) iqRange = "70–79 · Borderline";
  else iqRange = "Below 70 · Very Low";
  $("iqScore").textContent = iqScore;
  $("iqRange").textContent = iqRange;

  const ring = document.querySelector(".score-ring");
  ring.style.background = `radial-gradient(circle at center,#fff 61%,transparent 62%),conic-gradient(var(--orange) ${pct*3.6}deg,#e7edf2 0deg)`;

  renderCategoryBreakdown();
  saveResult({correct,pct,elapsed});
  showScreen("resultScreen");
}

function renderCategoryBreakdown(){
  const cats = [...new Set(questions.map(q=>q.category))];
  const wrap = $("categoryBreakdown");
  wrap.innerHTML = "";
  cats.forEach(cat=>{
    const indexes = questions.map((q,i)=>q.category===cat?i:-1).filter(i=>i>=0);
    const score = indexes.filter(i=>answers[i]===questions[i].answer).length;
    const pct = Math.round(score/indexes.length*100);
    wrap.innerHTML += `<div class="category-row">
      <strong>${cat}</strong>
      <div class="cat-bar"><div style="width:${pct}%"></div></div>
      <span>${score}/${indexes.length}</span>
    </div>`;
  });
}

function saveResult(data){
  const history = JSON.parse(localStorage.getItem("tmax_iq_history")||"[]");
  history.push({
    name:$("candidateName").value,
    position:$("candidatePosition").value,
    candidateId:$("candidateId").value,
    date:new Date().toISOString(),
    ...data
  });
  localStorage.setItem("tmax_iq_history",JSON.stringify(history.slice(-50)));
}

$("reviewBtn").addEventListener("click",()=>{
  const list = $("reviewList");
  list.innerHTML = "";
  questions.forEach((q,i)=>{
    const isCorrect = answers[i]===q.answer;
    const selected = answers[i]===null ? "No answer" : `${String.fromCharCode(65+answers[i])}. ${q.choices[answers[i]]}`;
    const correctText = `${String.fromCharCode(65+q.answer)}. ${q.choices[q.answer]}`;
    list.innerHTML += `<article class="review-item ${isCorrect?"correct":"incorrect"}">
      <h4>${i+1}. ${q.question}</h4>
      <p class="review-answer">Your answer: ${selected}</p>
      <p class="review-answer">Correct answer: ${correctText}</p>
      <p>${q.explanation}</p>
    </article>`;
  });
  showScreen("reviewScreen");
});
$("backToResultBtn").addEventListener("click",()=>showScreen("resultScreen"));
$("printBtn").addEventListener("click",()=>window.print());
$("retakeBtn").addEventListener("click",()=>{
  localStorage.setItem("tmax_iq_retakes",getRetakes()+1);
  updateRetakes();
  showScreen("welcomeScreen");
  $("timer").textContent="60:00";
  $("answeredCount").textContent="0/50";
});
