window.cpb={
 org:async()=>(await fetch('/api/organizations').then(r=>r.json())).find(o=>o.capabilities.includes('chat')).uuid,
 quota:async()=>{const o=await cpb.org();const u=await fetch(`/api/organizations/${o}/usage`).then(r=>r.json());return {five_hour:u.five_hour&&u.five_hour.utilization,seven_day:u.seven_day&&u.seven_day.utilization,seven_day_resets_at:u.seven_day&&u.seven_day.resets_at};},
 recent:async(n=10)=>{const o=await cpb.org();const L=await fetch(`/api/organizations/${o}/chat_conversations?limit=${n}`).then(r=>r.json());const out=[];for(const c of L)out.push(await cpb.chat(c.uuid,o));return out;},
 // Thuật ngữ trong glossary-en-vi (Đã thử 04/12: raw.githubusercontent.com tải được từ claude.ai)
 gl:async()=>{if(cpb._g)return cpb._g;const g=[];for(const f of ['claude-ai-tools','ai-general','pm-agile','jira-software']){const t=await fetch(`https://raw.githubusercontent.com/manhcuongdtbk/glossary-en-vi/main/${f}.csv`).then(r=>r.text()).catch(()=>'');
  t.split('\n').slice(1).forEach(l=>{const m=l.match(/^([^,"]+),("?)([^,"]*)/);if(!m)return;const p=m[1].match(/^(.*?)\s*\((.*)\)$/),vi=m[3].split(' / ')[0];
   if(!p)g.push({t:m[1].trim(),vi});else{g.push({t:p[1],vi});if(/\s/.test(p[2])||p[2]===p[2].toUpperCase())g.push({t:p[2],vi});}});}
  return cpb._g=g;},
 KNOWN:'model token prompt skill project chat memory artifact connector tool session account effort subagent harness context workspace agent thinking template epic task subtask bug story board workflow status label repository repo branch commit deployment dashboard automation assignee reporter space transition sprint backlog kanban risk issue retrospective iteration refinement tailoring stakeholder deliverable increment training ai mcp jql pr wip|main agent|tab claude|tab code|claude code cli|built-in browser|claude in chrome|scheduled task|usage limit|instructions for claude|project instructions|pull request|work item|acceptance criteria|product owner|scrum master|product backlog|definition of done',
 ACR:'AI OK PASS FAIL TL API URL CSV JSON HTML CSS JS PDF UI UX PR CLI ID PMP PMI ACP CPB KB MB GB SVG PNG MCP JQL WIP README CLAUDE AGENTS SKILL CI CD CDN MIT HTTP HTTPS DOM SDK SSH DNS SQL REST JWT IDE OS RAM CPU GPU AWS LG PM QA QC BA KPI SLA OKR ROI MVP',
 chat:async(id,o)=>{o=o||await cpb.org();const j=await fetch(`/api/organizations/${o}/chat_conversations/${id}?tree=False&rendering_mode=messages&render_all_tools=true`).then(r=>r.json());const GL=await cpb.gl();
  const M=j.chat_messages||[],T=s=>new Date(s).getTime();let us=0,cap=0,asks=0,hum=0,prev=null,noThink=0,vis=0;const F=[],shown=[],V=new Set(),H=[],HID=[];
  const add=g=>{g=Math.max(0,g);us+=g;cap+=Math.min(g,1800);};// trần 30 phút mỗi khoảng chờ
  M.forEach((m,mi)=>{if(m.sender==='human'){hum++;H.push({mi,t:(m.content||[]).filter(b=>b.type==='text').map(b=>b.text).join(' ')});if(prev)add((T(m.created_at)-prev)/1000);return;}
   const a=m.content||[];let usedN=null;a.forEach((b,i)=>{
    // Tin SendUserMessage được lưu thành khối text có collapsible:false (Đã thử 03/12, CPB-92)
    if(b.type==='text'&&(b.collapsible===false||!a.slice(i+1).some(c=>c.type==='tool_use')))shown.push({mi,t:b.text||''});
    // Chữ thường > 200 ký tự mà sau nó còn tool call → bị thu gọn, bạn không thấy; bắt cả khi có tool khác chen trước ô chọn (CPB-102)
    if(b.type==='text'&&b.collapsible!==false&&(b.text||'').trim().length>200){const nt=a.slice(i+1).find(c=>c.type==='tool_use');
     if(nt){const q=a.slice(i+1).find(c=>c.type==='tool_use'&&/AskUser|SendUserMessage/.test(c.name)),ask=!!q&&/AskUser/.test(q.name);
      F.push(['4 chữ thường bị ẩn: '+(ask?'trước ô chọn':'giữa tool call'),mi]);HID.push({mi,where:ask?'trước ô chọn':'trước '+nt.name.replace(/^mcp__[^_]+__/,''),head:b.text.trim().slice(0,60).replace(/\s+/g,' ')});}}
    if(b.type==='tool_use'&&/SendUserMessage/.test(b.name))shown.push({mi,t:(b.input&&b.input.message)||''});
    if(b.type==='tool_use'&&/show_widget|chart_display/.test(b.name)){vis++;V.add(mi);}
    if(b.type==='tool_use'&&/bash/i.test(b.name)){const c=((b.input&&b.input.command)||'').replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\s*\1\b/g,''),// bỏ heredoc (CPB-113)
     lp=/\b(while|until|for)\b[^\n]*;\s*do\b[\s\S]*\bsleep\b[\s\S]*\bdone\b/.test(c);for(const s of c.matchAll(/\bsleep\s+(\$\w+|\d+(?:\.\d+)?)([smh]?)(?![\w.])/g)){const sec=+s[1]*({m:60,h:3600}[s[2]]||1);if(lp||!(sec<5)){F.push(['3 chờ: '+s[0]+(lp?' (vòng lặp)':''),mi]);break;}}}
    if(b.type==='tool_use'&&/javascript/i.test(b.name)){const s=((b.input&&b.input.text)||'').match(/setTimeout\([^)]*?,\s*(\d+)\s*\)/);if(s&&+s[1]>=5000)F.push(['3 chờ: setTimeout '+s[1]+' ms',mi]);}
    if(b.type==='tool_use'&&/AskUser/.test(b.name)){asks++;
     let p,n;for(let k=i-1;k>=0;k--)if(a[k].type==='thinking'){p=a[k];break;}
     for(let k=i+1;k<a.length;k++)if(a[k].type==='thinking'){n=a[k];break;}
     if(!p||!n){noThink++;return;}if(n===usedN)return;usedN=n;add((T(n.start_timestamp)-T(p.stop_timestamp))/1000);}});
   prev=T(m.created_at);});
  const clean=t=>t.replace(/```[\s\S]*?```/g,'').replace(/`[^`\n]*`/g,'').replace(/\]\([^)]*\)/g,']').replace(/https?:\/\/\S+/g,'');
  // Số đo: thập phân, %, a/b, hoặc ≥ 10 kèm đơn vị đo; bỏ ngày, giờ, mã Jira, phiên bản, số thứ tự, số sau ~ ≥ ≤ (ước chừng, ngưỡng), dòng estimate
  const NUM=t=>[...t.split('\n').filter(l=>!/estimate|actual/i.test(l)).join('\n').replace(/\b[A-Z][A-Z0-9]*-\d+/g,'').replace(/\d{4}-\d{2}-\d{2}\S*/g,'').replace(/\b\d{2}\/(0[1-9]|1[0-2])(\/\d{2,4})?\b|(ngày|vào|từ|tới|đến|hạn|họp|trước|sau|lúc)\s*\d{1,2}\/(0?[1-9]|1[0-2])\b/gi,'').replace(/\b\d{1,2}:\d{2}\b/g,'').replace(/(Opus|Sonnet|Haiku|Fable|Mythos|bản|bước|tầng|bài|mục|đợt|phép kiểm|tiêu chí|hình|Sprint|D)\s*\d+(\.\d+)*[a-z]?((,|và|→|\s)+\d+(\.\d+)+[a-z]?)*/gi,'')
   .replace(/\bv?\d+(\.\d+){2,}\b/g,'').replace(/^\s*([-*]\s*)?\d+[.)]\s/gm,'').replace(/#\d+|(zoom|phóng)( về)? \d+%|100%/g,'').replace(/\d+([.,]\d+)?\s*[–-]\s*\d+([.,]\d+)?/g,'')
   .matchAll(/(?<![\p{L}\p{N}_.,\/])(?<![~≥≤<>]\s?|khoảng\s)(\d+(?:[.,]\d+)?%?(?:\/\d+)?)(?![\p{L}\p{N}_])(\s*(phút|giây|giờ|KB|MB|token|ký tự|lần|lỗi))?/gu)].filter(m=>/,\d|%/.test(m[1])||/\/\d+$/.test(m[1])&&!/\/(19|20)\d\d$/.test(m[1])||parseFloat(m[1])>=10&&m[2]);
  const LAB=/Đã thử|Tài liệu chính thức|Mô tả tool|Số đếm|Suy ra/i,EXEMPT=/estimate|actual|số giả|mock/i;
  const G=[];shown.forEach(s=>{if(!s.t.trim())return;const g=G[G.length-1];if(g&&g.mi===s.mi)g.t+='\n\n'+s.t;else G.push({mi:s.mi,t:s.t});});
  const KN=new Set(cpb.KNOWN.split(/[ |]/).concat(cpb.KNOWN.split('|'))),ACR=new Set(cpb.ACR.split(' ')),seen=new Set();
  const terms=GL.filter(x=>!KN.has(x.t.toLowerCase())).sort((a,b)=>b.t.length-a.t.length);
  const expl=(t,i,len,vi)=>{const af=t.slice(i+len,i+len+30).replace(/^[*_"'”\s]+/,''),bf=t.slice(Math.max(0,i-80),i);
   return /^[(=:—–]/.test(af)||/^(là|nghĩa là|tức là|hay)(?![\p{L}])/u.test(af)||/\(\s*[*_"']*$/.test(bf)||(vi&&t.slice(Math.max(0,i-80),i+len+120).toLowerCase().includes(vi.toLowerCase()))||/^\s*\|[^|\n]*$/.test(bf.split('\n').pop())&&/\|/.test(t.slice(i+len).split('\n')[0]);};
  G.forEach(({mi,t})=>{const c=clean(t),ct=clean(t.replace(/quy ước|ước (lượng|tính|chừng)/gi,'').replace(/"[^"\n]{0,12}"/g,''));
   const ab=ct.match(/(^|[\s(\[])(vd[.:]|\[?TL\]?|ước)(?=[\s,.:)\]]|$)/gi);if(ab)F.push(['2 viết tắt: '+ab.join(' ').trim(),mi]);
   const L=t.replace(/```[\s\S]*?```/g,'').split('\n'),isRow=l=>/^\s*\|.*\|\s*$/.test(l);L.forEach((l,li)=>{if(!isRow(l)||(li>0&&isRow(L[li-1])))return;
    if(l.trim().slice(1,-1).split('|').length>3)F.push(['4 bảng > 3 cột',mi]);
    if(li>0&&L[li-1].trim()!=='')F.push(['4 bảng dính dòng trên',mi]);if(/^\s*\|[\s:|-]+\|\s*$/.test(l)&&li>1&&L[li-1].trim()===''&&isRow(L[li-2]))F.push(['4 bảng vỡ: dòng trống giữa tiêu đề và |---|',mi]);});
   // 1 hình: tin có ≥ 3 số đo (không tính dòng estimate/actual) mà lượt đó không có widget/chart
   const n=NUM(c).length;if(!V.has(mi)&&n>=3)F.push([`1 hình: tin có ${n} số đo, không có widget/chart`,mi]);
   // 6 bằng chứng: đoạn có số khẳng định mà không có nhãn
   // đoạn ngay sau tiêu đề hoặc đoạn kết thúc bằng ":" có nhãn (ví dụ bảng số liệu) được kế thừa nhãn
   const P=c.replace(/"[^"\n]*"/g,'').split(/\n\s*\n/),nb=P.filter((p,k)=>NUM(p).length&&!LAB.test(p)&&!EXEMPT.test(p)&&!(k&&LAB.test(P[k-1])&&/:\s*$|^\s*(#|\*\*[^\n]*\*\*\s*$)/.test(P[k-1])));if(nb.length)F.push([`6 bằng chứng: ${nb.length} đoạn có số, không nhãn: "${nb[0].trim().slice(0,50)}"`,mi]);
   // 2 thuật ngữ: lần đầu xuất hiện, bạn chưa gõ trước đó, không kèm nghĩa
   const hb=H.filter(h=>h.mi<mi).map(h=>h.t).join(' ').toLowerCase(),miss=[];
   const chk=(w,i,vi)=>{const k=w.toLowerCase();if(seen.has(k))return;seen.add(k);if(hb.includes(k))return;if(!expl(c,i,w.length,vi))miss.push(w);};
   terms.forEach(x=>{const m=c.match(new RegExp(`(?<![\\p{L}\\p{N}_-])${x.t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?![\\p{L}\\p{N}_])`,'iu'));if(m)chk(x.t,m.index,x.vi);});
   for(const m of c.matchAll(/(?<![\p{L}\p{N}_\-.\/])[A-Z]{2,6}(?![\p{L}\p{N}_]|-\d|\.\w)/gu))if(!ACR.has(m[0])&&!/^([A-F]{3}){1,2}$/.test(m[0]))chk(m[0],m.index);
   if(miss.length)F.push(['2 thuật ngữ: lần đầu không kèm nghĩa '+miss.join(', '),mi]);});
  if(!GL.length)F.push(['2 thuật ngữ: không tải được glossary-en-vi, chỉ chấm chữ viết hoa',-1]);
  // Tin báo cáo: có "xong" → tin Claude cuối trước tin "xong" cuối cùng; không có → tin cuối có "Còn việc dở"/"nhắn xong"; không có nữa → tin Claude cuối.
  const xi=M.findLastIndex(m=>m.sender==='human'&&/(^|\n)\s*[*-]?\s*xong\s*$/i.test((m.content||[]).filter(b=>b.type==='text').map(b=>b.text).join(' ')));
  const last=xi>=0?[...G].reverse().find(g=>g.mi<xi):([...G].reverse().find(g=>/còn việc dở|nhắn xong/i.test(g.t))||G[G.length-1]);
  if(last&&!/estimate[\s\S]*actual/i.test(last.t))F.push(['bước 4 tin báo cáo thiếu estimate/actual',last.mi]);
  const first2=G.slice(0,2).map(g=>g.t).join('\n'),cnt={};F.forEach(f=>{const k=f[0].split(':')[0];cnt[k]=(cnt[k]||0)+1;});
  const nq=HID.filter(h=>h.where==='trước ô chọn').length;
  return {...(HID.length?{ALERT:`⚠ ${HID.length} đoạn chữ thường bị ẩn, bạn không thấy (${nq} trước ô chọn, ${HID.length-nq} giữa tool call) — gửi lại bằng SendUserMessage, ghi vào tin báo cáo`}:{}),
   hidden_text:HID.length,hidden_list:HID.slice(0,10),chat:j.name,date:(M[0]||{}).created_at,total_minutes:M.length?+((T(M[M.length-1].created_at)-T(M[0].created_at))/60000).toFixed(1):0,
   your_minutes:+(us/60).toFixed(1),your_minutes_capped:+(cap/60).toFixed(1),questions:asks,questions_unmeasured:noThink,your_messages:hum,visuals:vis,glossary_terms:GL.length,
   pre_check:/(còn giá trị|đánh giá trước|đáng làm)/i.test(first2)?'PASS':'FAIL',issues:F.length,by_check:cnt,details:F.slice(0,25)};}
};
