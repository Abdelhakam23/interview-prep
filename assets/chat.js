(() => {
  const root = document.createElement("div");
  root.className = "chat";
  root.innerHTML = `
    <section class="chat-panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden>
      <header class="chat-head">
        <p class="chat-title" id="chat-title">Study assistant</p>
        <button class="chat-close" type="button" aria-label="Close assistant">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </header>
      <div class="chat-log" role="log" aria-live="polite">
        <p class="chat-intro">Ask about the question you have open, or about React, TypeScript, Next.js and the browser.</p>
      </div>
      <form class="chat-form">
        <label class="chat-label" for="chat-input">Your question</label>
        <textarea id="chat-input" rows="2" placeholder="Explain this question differently"></textarea>
        <button class="chat-send" type="submit">Send</button>
      </form>
    </section>
    <button class="chat-toggle" type="button" aria-expanded="false" aria-controls="chat-panel" aria-label="Open study assistant">
      <span class="chat-orbit" aria-hidden="true"></span>
      <svg class="chat-spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4c.55 3.5 2.55 5.5 6.05 6.05-3.5.55-5.5 2.55-6.05 6.05-.55-3.5-2.55-5.5-6.05-6.05C9.45 8.9 11.45 6.9 12 3.4Z"/><path d="M18.2 14.6c.3 1.75 1.25 2.7 3 3-1.75.3-2.7 1.25-3 3-.3-1.75-1.25-2.7-3-3 1.75-.3 2.7-1.25 3-3Z"/></svg>
      <svg class="chat-cross" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>
    </button>`;
  document.body.appendChild(root);

  const toggle = root.querySelector(".chat-toggle");
  const panel = root.querySelector(".chat-panel");
  const log = root.querySelector(".chat-log");
  const form = root.querySelector(".chat-form");
  const input = root.querySelector("#chat-input");
  const closeButton = root.querySelector(".chat-close");
  const history = [];
  let context = "";
  let busy = false;

  function questionContext() {
    const item = document.querySelector('.item[data-open="true"]');
    if (!item) return "";
    const number = item.querySelector(".item-n")?.textContent.trim() || "";
    const question = item.querySelector(".item-q")?.textContent.trim() || "";
    const answer = item.querySelector(".answer .prose")?.innerText.trim() || "";
    if (!question) return "";
    return [`Question ${number}`.trim(), question, answer].filter(Boolean).join("\n").slice(0, 5000);
  }

  function open() {
    context = questionContext();
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close study assistant");
    input.focus();
  }

  function close() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open study assistant");
    toggle.focus();
  }

  function bubble(text, kind) {
    const line = document.createElement("div");
    line.className = "chat-msg " + kind;
    if (kind.startsWith("bot")) {
      const inline = (value) => {
        value.replace(/^#{1,6}\s+/gm, "").split(/(\*\*[^*]+\*\*)/g).forEach((piece) => {
          if (/^\*\*[^*]+\*\*$/.test(piece)) {
            const strong = document.createElement("strong");
            strong.textContent = piece.slice(2, -2);
            line.appendChild(strong);
          } else if (piece) {
            line.appendChild(document.createTextNode(piece));
          }
        });
      };
      const fence = /```[a-zA-Z0-9]*\n?([\s\S]*?)```/g;
      let at = 0;
      let match;
      while ((match = fence.exec(text))) {
        if (match.index > at) inline(text.slice(at, match.index));
        const pre = document.createElement("pre");
        pre.textContent = match[1].replace(/\n$/, "");
        line.appendChild(pre);
        at = match.index + match[0].length;
      }
      if (at < text.length) inline(text.slice(at));
    } else {
      line.textContent = text;
    }
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    return line;
  }

  toggle.addEventListener("click", () => (panel.hidden ? open() : close()));
  closeButton.addEventListener("click", close);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) close();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;
    busy = true;
    input.value = "";
    bubble(message, "me");
    const waiting = bubble("Thinking", "bot waiting");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, context, history }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.reply) throw new Error(data.error || "The assistant is unavailable right now.");
      waiting.remove();
      bubble(data.reply, "bot");
      history.push({ role: "user", text: message }, { role: "assistant", text: data.reply });
    } catch (error) {
      waiting.remove();
      bubble(error.message || "The assistant is unavailable right now.", "bot failed");
    } finally {
      busy = false;
      input.focus();
    }
  });
})();
