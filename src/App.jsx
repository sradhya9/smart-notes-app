// App.jsx
import React, { useEffect, useState } from "react";
import "./App.css";

export default function App() {
  useEffect(() => {
    // Restore theme invert hack only if previously set to dark
    const theme = localStorage.getItem("smart-notes-theme");
    if (theme === "dark") document.documentElement.style.filter = "invert(1) hue-rotate(180deg)";
  }, []);

  const [notes, setNotes] = useState([]);
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [query, setQuery] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("smart-notes-v1");
    if (saved) setNotes(JSON.parse(saved));
    const theme = localStorage.getItem("smart-notes-theme");
    setDark(theme === "dark");
  }, []);
  useEffect(() => localStorage.setItem("smart-notes-v1", JSON.stringify(notes)), [notes]);
  useEffect(() => localStorage.setItem("smart-notes-theme", dark ? "dark" : "light"), [dark]);

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
  function mockAI(noteText){
    const words = noteText.split(/\s+/).filter(Boolean);
    const summary = words.slice(0,10).join(" ") + (words.length>10?"...":"");
    const tags = Array.from(new Set(words.filter(w=>w.length>3).slice(0,3).map(w=>w.toLowerCase().replace(/[^a-z0-9]/g,"") )));
    const mood = noteText.match(/\b(happy|excited|sad|todo|urgent|important)\b/i)?.[0] || "neutral";
    return {summary, tags, mood};
  }

  function saveNote(){
    if (!text.trim()) return;
    if (editingId){
      setNotes(prev => prev.map(n => n.id === editingId ? {...n, text, updatedAt: Date.now()} : n));
      setEditingId(null); setText(""); return;
    }
    const ai = mockAI(text);
    const newNote = {id: uid(), text: text.trim(), createdAt: Date.now(), updatedAt: Date.now(), pinned:false, summary:ai.summary, tags:ai.tags, mood:ai.mood};
    setNotes(prev => [newNote, ...prev]); setText("");
  }
  function startEdit(note){ setEditingId(note.id); setText(note.text); window.scrollTo({top:0,behavior:'smooth'}); }
  function deleteNote(id){ if(!window.confirm('Delete this note?')) return; setNotes(prev => prev.filter(n => n.id !== id)); }
  function togglePin(id){ setNotes(prev => prev.map(n => n.id===id?{...n,pinned:!n.pinned,updatedAt:Date.now()}:n)); }
  function clearAll(){ if(!window.confirm('Clear all notes?')) return; setNotes([]); }
  function downloadAll(){ const blob = new Blob([JSON.stringify(notes,null,2)],{type:'application/json'}); const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='smart-notes.json'; a.click(); URL.revokeObjectURL(url); }

  function escapeRegExp(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
  function highlightText(text, query){ if(!query) return text; const re = new RegExp(`(${escapeRegExp(query)})`,'ig'); return text.split(re).map((part,i)=> re.test(part) ? <mark key={i}>{part}</mark> : part); }

  const filtered = notes.filter(n => { if(!query) return true; const q=query.toLowerCase(); return n.text.toLowerCase().includes(q) || (n.tags||[]).some(t=>t.includes(q)) || (n.summary||'').toLowerCase().includes(q); });
  const sorted = filtered.slice().sort((a,b) => { if (a.pinned !== b.pinned) return a.pinned ? -1 : 1; return sortOrder === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt; });

  return (
    <div className={"app " + (dark? 'dark-theme' : '')}>
      <div className="frame">
        <aside className="panel">
          <div className="brand">
            <div className="logo">SN</div>
            <div>
              <h1>Smart Notes Pro</h1>
              <div className="subtitle">Fast notes, smart summaries, beautiful organization.</div>
            </div>
          </div>

          <div className="compose-area">
            <textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Write a quick note — auto-suggests summary, tags & mood."></textarea>
            <div className="row">
              <div className="controls">
                <button className="btn" onClick={saveNote}>{editingId ? 'Update Note' : 'Add Note'}</button>
                {editingId && <button className="btn secondary" onClick={()=>{setEditingId(null); setText('')}}>Cancel</button> }
              </div>
              <div style={{display:'flex',gap:8}}>
                <button className="small-btn" onClick={downloadAll}>Download</button>
                <button className="small-btn" onClick={clearAll}>Clear</button>
              </div>
            </div>
          </div>

          <div className="searchbar">
            <input placeholder="Search notes or tags..." value={query} onChange={e=>setQuery(e.target.value)} />
            <select className="select" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>

          <div className="notes-list">
            {sorted.slice(0,6).map(n => (
              <div key={n.id} className="note-card" style={{borderLeft: n.pinned ? `4px solid var(--accent)` : '4px solid transparent'}}>
                <div className="card-top">
                  <div className="meta"><small>{new Date(n.createdAt).toLocaleString()}</small></div>
                  <div className="actions">
                    <button onClick={()=>togglePin(n.id)} title="Pin/unpin">{n.pinned ? '📌' : '📍'}</button>
                    <button onClick={()=>startEdit(n)} title="Edit">✏️</button>
                  </div>
                </div>
                <div className="text">{highlightText(n.text, query)}</div>
                <div className="summary"><strong>Summary:</strong> {n.summary}</div>
                <div className="tags">{n.tags?.map(t=> <div className="tag" key={t}>#{t}</div>)}</div>
              </div>
            ))}
            {sorted.length === 0 && <div className="empty">No notes yet — add your first note to see suggestions.</div>}
          </div>
        </aside>

        <main className="main">
          <div className="panel toolbar">
            <div style={{display:'flex',gap:12,alignItems:'center'}}>
              <h2 style={{margin:0}}>All Notes</h2>
              <div style={{color:'var(--muted)'}}>{notes.length} total</div>
            </div>
            <div className="floating-theme">
              <button className="small-btn" onClick={()=>{ setDark(d=>!d); if(!dark) document.documentElement.style.filter='invert(1) hue-rotate(180deg)'; else document.documentElement.style.filter=''; }}>{dark? 'Dark' : 'Light'}</button>
              <button className="small-btn" onClick={()=>window.location.reload()}>Refresh</button>
            </div>
          </div>

          <div className="grid" style={{marginTop:16}}>
            {sorted.map(n => (
              <article key={n.id} className="note-card" style={{borderLeft: n.pinned ? `4px solid var(--accent-2)` : '4px solid transparent'}}>
                <div className="card-top">
                  <div className="meta"><small>{new Date(n.createdAt).toLocaleString()}</small><small style={{marginLeft:8,color:'var(--muted)'}}>{n.mood}</small></div>
                  <div className="actions">
                    <button onClick={()=>togglePin(n.id)}>{n.pinned ? '📌' : '📍'}</button>
                    <button onClick={()=>startEdit(n)}>✏️</button>
                    <button onClick={()=>deleteNote(n.id)}>🗑️</button>
                  </div>
                </div>
                <div className="text">{highlightText(n.text, query)}</div>
                <div className="summary"><strong>Summary:</strong> {n.summary}</div>
                <div className="tags">{n.tags?.map(t=> <div className="tag" key={t}>#{t}</div>)}</div>
              </article>
            ))}
          </div>

        </main>
      </div>
    </div>
  );
}
