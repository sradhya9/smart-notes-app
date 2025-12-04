import React, { useEffect, useState } from "react";
import "./App.css";

// Helper: generate id
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

// Mock AI: simple summary/tags/mood generator
function mockAI(noteText) {
  const words = noteText.split(/\s+/).filter(Boolean);
  const summary = words.slice(0, 10).join(" ") + (words.length > 10 ? "..." : "");
  const tags = Array.from(new Set(
    words.filter(w => w.length>3).slice(0,3).map(w => w.toLowerCase().replace(/[^a-z0-9]/g,""))
  ));
  const mood = noteText.match(/\b(happy|excited|sad|todo|urgent|important)\b/i)?.[0] || "neutral";
  return { summary, tags, mood };
}

// Highlight matched query in text using <mark>
function highlightText(text, query) {
  if (!query) return text;
  const re = new RegExp(`(${escapeRegExp(query)})`, "ig");
  return text.split(re).map((part, i) =>
    re.test(part) ? <mark key={i}>{part}</mark> : part
  );
}
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [query, setQuery] = useState("");
  const [sortOrder, setSortOrder] = useState("newest"); // or 'oldest'
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("smart-notes-v1");
    if (saved) setNotes(JSON.parse(saved));
    const theme = localStorage.getItem("smart-notes-theme");
    setDark(theme === "dark");
  }, []);

  useEffect(() => {
    localStorage.setItem("smart-notes-v1", JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem("smart-notes-theme", dark ? "dark" : "light");
  }, [dark]);

  function saveNote() {
    if (!text.trim()) return;
    if (editingId) {
      setNotes(prev => prev.map(n => n.id === editingId ? { ...n, text, updatedAt: Date.now() } : n));
      setEditingId(null);
      setText("");
      return;
    }
    const ai = mockAI(text);
    const newNote = {
      id: uid(),
      text: text.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      pinned: false,
      summary: ai.summary,
      tags: ai.tags,
      mood: ai.mood,
    };
    setNotes(prev => [newNote, ...prev]);
    setText("");
  }

  function startEdit(note) {
    setEditingId(note.id);
    setText(note.text);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function deleteNote(id) {
    if (!confirm("Delete this note?")) return;
    setNotes(prev => prev.filter(n => n.id !== id));
  }
  function togglePin(id) {
    setNotes(prev => prev.map(n => n.id===id ? {...n, pinned: !n.pinned, updatedAt: Date.now()} : n));
  }
  function clearAll() {
    if (!confirm("Clear all notes?")) return;
    setNotes([]);
  }
  function downloadAll() {
    const blob = new Blob([JSON.stringify(notes, null, 2)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smart-notes.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  // Filter, sort, with pinned on top
  const filtered = notes.filter(n => {
    if (!query) return true;
    const q = query.toLowerCase();
    return n.text.toLowerCase().includes(q) || (n.tags || []).some(t => t.includes(q)) || (n.summary || "").toLowerCase().includes(q);
  });

  const sorted = filtered.slice().sort((a,b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1; // pinned first
    return sortOrder === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
  });

  return (
    <div className={dark ? "app dark" : "app"}>
      <header className="top">
        <h1>Smart Notes Pro</h1>
        <div className="controls">
          <button onClick={() => setDark(d => !d)} aria-label="toggle theme">{dark ? "🌙" : "🌞"}</button>
        </div>
      </header>

      <section className="compose">
        <textarea
          placeholder="Write a note... (the app will auto-generate summary, tags, mood)"
          value={text}
          onChange={e => setText(e.target.value)}
          rows={4}
        />
        <div className="row">
          <div>
            <button onClick={saveNote}>{editingId ? "Update Note" : "Add Note"}</button>
            {editingId && <button onClick={() => { setEditingId(null); setText(""); }}>Cancel</button>}
          </div>
          <div className="mini-controls">
            <button onClick={downloadAll}>Download JSON</button>
            <button onClick={clearAll}>Clear All</button>
          </div>
        </div>
      </section>

      <section className="searchbar">
        <input
          placeholder="Search notes (case-insensitive, highlight matches)..."
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <select value={sortOrder} onChange={e => setSortOrder(e.target.value)}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </select>
      </section>

      <main className="notes-grid">
        {sorted.length === 0 ? <p className="empty">No notes yet.</p> : null}
        {sorted.map(note => (
          <article key={note.id} className={`note-card ${note.pinned ? "pinned" : ""}`}>
            <div className="card-top">
              <div className="meta">
                <small>{new Date(note.createdAt).toLocaleString()}</small>
                <small className="mood">{note.mood}</small>
              </div>
              <div className="actions">
                <button onClick={() => togglePin(note.id)} title="Pin/unpin">{note.pinned ? "📌" : "📍"}</button>
                <button onClick={() => startEdit(note)} title="Edit">✏️</button>
                <button onClick={() => deleteNote(note.id)} title="Delete">🗑️</button>
              </div>
            </div>

            <div className="card-body">
              <p className="text">{highlightText(note.text, query)}</p>
              <p className="summary"><strong>Summary:</strong> {note.summary}</p>
              {note.tags && note.tags.length>0 && <p className="tags">{note.tags.map(t => <span key={t} className="tag">#{t}</span>)}</p>}
            </div>

            <footer className="card-footer">
              <small>Updated: {new Date(note.updatedAt).toLocaleString()}</small>
            </footer>
          </article>
        ))}
      </main>
    </div>
  );
}
