let players = [];
let isNight = true;
let seerUsed = false;
let voteUsed = false;
let nightTarget = null;
let wolfStunned = false;
let hunterInAction = false;

const rolesData = {
    "ชาวบ้าน": "ไม่มีพลังพิเศษ",
    "หมาป่า": "ส่องเจอเป็นหมาป่า",
    "มนุษย์หมาป่า": "ส่องเจอเป็นคนธรรมดา",
    "หมาป่าจ่าฝูง": "ส่องเจอเป็นหมาป่า",
    "เซีย": "ส่องบทบาทได้คืนละ 1 คน",
    "บอดี้การ์ด": "ถ้าตาย จะเซฟไม่ได้อีก",
    "นายพราน": "ถ้าตาย จะได้ยิงปืนล้างแค้น",
    "คนบ้า": "ถ้าโดนโหวตออก = เกมจบ",
    "กามเทพ": "เลือกคู่รัก 2 คนในคืนแรก",
    "แม่มด": "มียาชุบและยาพิษ",
    "ผู้ติดเชื้อ": "ถ้าตาย คืนถัดไปหมาป่าฆ่าไม่ได้",
    "ผู้อาวุโส": "หมาป่าต้องฆ่า 2 ครั้ง",
    "จอมเวทย์": "สั่งใบ้ห้ามพูดตอนกลางวัน"
};

const rolesList = Object.keys(rolesData);

window.onload = function() {
    const saved = localStorage.getItem('ww_v12_players');
    if (saved) { 
        players = JSON.parse(saved); 
        renderSetup(); 
    }
};

function saveData() { 
    localStorage.setItem('ww_v12_players', JSON.stringify(players)); 
}

function addPlayer() {
    const input = document.getElementById('playerName');
    if (input.value.trim()) {
        players.push({ 
            name: input.value.trim(), 
            role: 'ชาวบ้าน', 
            alive: true, 
            lover: false, 
            protected: false, 
            lastProtected: false, 
            hunterFired: false 
        });
        input.value = ''; 
        saveData(); 
        renderSetup();
    }
}

function resetRolesOnly() {
    if(confirm("ล้างบทบาท?")) {
        players.forEach(p => { 
            p.role = 'ชาวบ้าน'; 
            p.lover = false; 
            p.alive = true; 
            p.protected = false; 
            p.lastProtected = false; 
            p.hunterFired = false; 
        });
        saveData(); 
        renderSetup();
    }
}

function clearAllData() {
    if(confirm("ลบข้อมูลทั้งหมด?")) { 
        localStorage.removeItem('ww_v12_players'); 
        players = []; 
        renderSetup(); 
    }
}

function renderSetup() {
    const list = document.getElementById('setupList');
    const startBtn = document.getElementById('startBtn');
    list.innerHTML = '';
    let lovers = players.filter(p => p.lover).length;
    startBtn.disabled = !(lovers === 2 && players.length >= 2);

    const selectedRoles = players.map(p => p.role).filter(r => r !== "ชาวบ้าน" && r !== "หมาป่า" && r !== "มนุษย์หมาป่า");

    players.forEach((p, i) => {
        list.innerHTML += `
            <div class="player-item" style="display:flex; justify-content:space-between; align-items:center;">
                <span>${p.name}</span>
                <div style="display:flex; gap:3px;">
                    <select onchange="updateRole(${i}, this.value)">
                        ${rolesList.map(r => {
                            const isTaken = selectedRoles.includes(r) && p.role !== r;
                            return `<option value="${r}" ${p.role===r?'selected':''} ${isTaken?'disabled':''}>${isTaken ? '🚫 ' : ''}${r}</option>`;
                        }).join('')}
                    </select>
                    <button onclick="toggleLover(${i})" style="background:${p.lover?'#ff748c':'#333'}; font-size:10px;">${p.lover ? '❤️' : 'คู่'}</button>
                    <button onclick="removePlayer(${i})" style="background:none; color:#666;">✕</button>
                </div>
            </div>
        `;
    });
}

function updateRole(index, val) { players[index].role = val; saveData(); renderSetup(); }
function removePlayer(index) { players.splice(index, 1); saveData(); renderSetup(); }
function toggleLover(index) {
    let lovers = players.filter(p => p.lover).length;
    if (!players[index].lover && lovers >= 2) return;
    players[index].lover = !players[index].lover;
    saveData(); renderSetup();
}

function startGame() {
    document.getElementById('setupSection').classList.add('hidden');
    document.getElementById('gameSection').classList.remove('hidden');
    renderGame();
}

function backToSetup() {
    if(confirm("กลับหน้าตั้งค่า?")) {
        players.forEach(p => { p.alive = true; p.protected = false; p.lastProtected = false; p.hunterFired = false; });
        isNight = true; seerUsed = false; voteUsed = false; nightTarget = null;
        document.getElementById('phaseTitle').innerText = "🌙 กลางคืน";
        document.getElementById('phaseBtn').innerText = "ไปที่กลางวัน ☀️";
        document.getElementById('setupSection').classList.remove('hidden');
        document.getElementById('gameSection').classList.add('hidden');
        renderSetup();
    }
}

function renderGame() {
    const list = document.getElementById('activeList');
    list.innerHTML = '';
    const bgAlive = players.some(p => p.role === 'บอดี้การ์ด' && p.alive);

    players.forEach((p, i) => {
        // เช็คว่าคนนี้เป็นกลุ่มหมาป่าไหม (ถ้าใช่ จะกดฆ่าตัวเอง/พวกเดียวกันไม่ได้)
        const isWolfTeam = ["หมาป่า", "หมาป่าจ้าฝูง", "มนุษย์หมาป่า"].includes(p.role);

        list.innerHTML += `
            <div class="player-item ${p.alive ? '' : 'dead'}">
                <div style="display:flex; justify-content:space-between;">
                    <span><strong>${p.name}</strong> <small>(${p.role})</small></span>
                    <div>
                        ${p.lover ? '<span class="status-badge" style="background:#ff748c">❤️</span>' : ''}
                        ${p.protected ? '<span class="status-badge" style="background:#00ffcc; color:black">🛡️</span>' : ''}
                        ${nightTarget === i ? '<span class="status-badge" style="background:#ff4d4d">🎯</span>' : ''}
                    </div>
                </div>
                <div style="margin-top:10px; display:flex; gap:5px;">
                    ${p.alive ? `
                        ${hunterInAction ? `<button class="btn-hunter-fire" onclick="actionHunterKill(${i})">🏹 ยิง</button>` : `
                            <button class="btn-kill ${!isNight?'hidden':''}" 
                                onclick="setTarget(${i})" 
                                ${ (wolfStunned===true || isWolfTeam) ? 'disabled' : '' }>🐺 เหยื่อ</button>
                            
                            <button class="btn-vote ${isNight||voteUsed?'hidden':''}" onclick="actionVote(${i})">⚖️ โหวต</button>
                            
                            ${bgAlive ? `<button class="btn-save ${!isNight?'hidden':''}" onclick="actionSave(${i})" ${p.lastProtected?'disabled':''}>🛡️ เซฟ</button>` : ''}
                            
                            <button class="btn-seer ${!isNight?'hidden':''}" onclick="actionSeer(${i})" ${seerUsed?'disabled':''}>👁️ ส่อง</button>
                        `}
                    ` : `☠️ ออกแล้ว`}
                </div>
            </div>
        `;
    });
}

function setTarget(index) { nightTarget = index; setLog(`หมาป่าเล็ง: ${players[index].name}`); renderGame(); }
function actionSave(index) { players.forEach(p => p.protected = false); players[index].protected = true; setLog(`🛡️ เซฟ: ${players[index].name}`); renderGame(); }
function actionSeer(index) {
    seerUsed = true;
    const role = players[index].role;
    const wolfRoles = ["หมาป่า", "หมาป่าจ่าฝูง"];
    let res = wolfRoles.includes(role) ? "หมาป่า 🐺" : "คนธรรมดา 👤";
    setLog(`👁️ ส่อง ${players[index].name}: ${res}`); renderGame();
}

function actionVote(index) {
    voteUsed = true;
    let deathNote = "โดนโหวตออก";
    if (players[index].role === 'คนบ้า') {
        deathNote = "โดนโหวตออก <b>(เกมจบ - คนบ้าชนะ)</b>";
    }
    processDeath(index, deathNote);
}

function actionHunterKill(targetIndex) { 
    hunterInAction = false; 
    setLog(`🏹 นายพรานยิง: ${players[targetIndex].name}`); 
    processDeath(targetIndex, "นายพรานยิง"); 
}

function processDeath(index, reason) {
    players[index].alive = false; 
    setLog(`💀 ${players[index].name} ตาย (${reason})`);
    
    if (players[index].lover) {
        const lover = players.find((pl, idx) => pl.lover && idx !== index && pl.alive);
        if (lover) { 
            lover.alive = false; 
            setLog(`💔 ${lover.name} ตายตามคู่รัก!`); 
            if (lover.role === 'นายพราน' && !lover.hunterFired) { 
                lover.hunterFired = true; 
                triggerHunter(); 
            } 
        }
    }
    if (players[index].role === 'นายพราน' && !players[index].hunterFired) { 
        players[index].hunterFired = true; 
        triggerHunter(); 
    } else { 
        renderGame(); 
    }
}

function triggerHunter() { 
    hunterInAction = true; 
    setLog(`🏹 <b>นายพรานตาย! เลือกยิงคืน (ปุ่มส้ม)</b>`); 
    renderGame(); 
}

function togglePhase() {
    if (isNight) {
        if (nightTarget !== null) {
            if (players[nightTarget].protected) setLog(`☀️ <b>เช้า:</b> บอดี้การ์ดช่วยไว้ได้!`);
            else { 
                if (players[nightTarget].role === 'ผู้ติดเชื้อ') wolfStunned = "pending"; 
                processDeath(nightTarget, "หมาป่าฆ่า"); 
            }
        } else setLog(`☀️ <b>เช้า:</b> ไม่มีคนตาย`);
        isNight = false; seerUsed = false; nightTarget = null;
    } else {
        isNight = true; voteUsed = false;
        players.forEach(p => { p.lastProtected = p.protected; p.protected = false; });
        wolfStunned = (wolfStunned === "pending") ? true : false;
    }
    document.getElementById('phaseTitle').innerText = isNight ? "🌙 กลางคืน" : "☀️ กลางวัน";
    document.getElementById('phaseBtn').innerText = isNight ? "ไปกลางวัน ☀️" : "ไปกลางคืน 🌙";
    renderGame();
}

function setLog(msg) { 
    document.getElementById('gameLog').innerHTML = `> ${msg}`; 
}