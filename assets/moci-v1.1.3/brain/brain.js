// MOCI Brain — offline contextual intelligence. No network, no paid LLM.
// Host supplies app context + knowledge topics (EN/BM). Brain picks emotion/animation/reply.
// Swap `responder` later for a real AI service without touching the character engine.

export class MociBrain {
  constructor({ appName='MOCI', language='en', knowledge=[], faqs=[], onResult=null, responder=null } = {}){
    this.appName = appName; this.language = language;
    this.knowledge = knowledge; this.faqs = faqs;
    this.onResult = onResult; this.responder = responder; // optional async (q, ctx) => {text, emotion, mood, topic}
    this.screen = 'home'; this.features = [];
  }
  setContext({ appName, screen, features } = {}){
    if (appName) this.appName = appName;
    if (screen) this.screen = screen;
    if (features) this.features = features;
  }
  setLanguage(lang){ this.language = lang==='ms' ? 'ms' : 'en'; }
  registerTopic(topic){ this.knowledge.push(topic); }
  registerFaq(faq){ this.faqs.push(faq); }
  _text(v){ return (v && typeof v==='object') ? (v[this.language] ?? v.en ?? v.ms ?? '') : (v||''); }
  _score(q, topic){
    const lc = q.toLowerCase();
    const words = (topic.keywords||[]).concat(topic.title?.en?topic.title.en.split(/\W+/):[], topic.title?.ms?topic.title.ms.split(/\W+/):[])
      .map(w=>String(w).toLowerCase()).filter(w=>w.length>2);
    let s = 0;
    for (const w of words) if (lc.includes(w)) s += topic.keywords?.map(k=>String(k).toLowerCase()).includes(w) ? 3 : 1;
    if (this.screen === topic.screen) s += 1;
    return s;
  }
  async ask(question){
    const q = String(question||'').trim();
    if (this.responder){
      try { const r = await this.responder(q, {appName:this.appName, screen:this.screen, language:this.language});
        if (r?.text) return this._emit({ text:String(r.text), emotion:r.emotion||'neutral', mood:r.mood||'EXPLAINING', topic:r.topic||null, source:'ai' }); }
      catch { /* fall through to offline */ }
    }
    if (!q) return this._emit({ text:this._text({en:`Hi! I'm MOCI, your ${this.appName} assistant. Ask me anything.`, ms:`Hai! Saya MOCI, pembantu ${this.appName} anda. Tanya saya apa-apa.`}), emotion:'happy', mood:'WELCOME', source:'offline' });
    const faq = this.faqs.find(f=>this._score(q, {keywords:f.keywords, title:f.q})>=3);
    if (faq) return this._emit({ text:this._text(faq.a), emotion:'happy', mood:'EXPLAINING', topic:faq.topic||null, source:'faq' });
    let best=null, bs=0;
    for (const t of this.knowledge){ const s=this._score(q,t); if(s>bs){bs=s;best=t;} }
    if (best && bs>=3) return this._emit({ text:this._text(best.answer), emotion:'thinking', mood:'EXPLAINING', topic:best.id||null, source:'knowledge' });
    const lo = q.toLowerCase();
    if (/(hello|hi|hey|hai|hei|selamat)/.test(lo)) return this._emit({ text:this._text({en:'Hello! How can I help?', ms:'Hai! Apa khabar? Boleh saya bantu?'}), emotion:'happy', mood:'WELCOME', source:'offline' });
    if (/(thank|thanks|terima kasih)/.test(lo)) return this._emit({ text:this._text({en:"You're welcome!", ms:'Sama-sama!'}), emotion:'happy', mood:'SUCCESS', source:'offline' });
    return this._emit({ text:this._text({en:`I can help offline with ${this.appName}. Try asking about ${this.knowledge.slice(0,3).map(t=>this._text(t.title)).join(', ')||'the features'}.`, ms:`Saya boleh bantu di luar talian dengan ${this.appName}. Cuba tanya tentang ${this.knowledge.slice(0,3).map(t=>this._text(t.title)).join(', ')||'ciri-ciri'}.`}), emotion:'concerned', mood:'HELPING', source:'offline' });
  }
  onEvent(kind){ // 'success' | 'error' | 'screen'
    if (kind==='success') return this._emit({ text:this._text({en:'Nice work!', ms:'Bagus!'}), emotion:'excited', mood:'SUCCESS', source:'event' });
    if (kind==='error') return this._emit({ text:this._text({en:"Don't worry — let's fix this together.", ms:'Jangan risau — kita selesaikan bersama.'}), emotion:'concerned', mood:'ERROR', source:'event' });
    return null;
  }
  _emit(r){ this.onResult?.(r); return r; }
}
