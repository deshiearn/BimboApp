// Storage layer: Supabase REST (when SUPABASE_URL + SUPABASE_SERVICE_KEY are set) or memory (lost on restart).
'use strict';
const PK = { app_config: 'key', app_users: 'id', payouts: 'id', deposits: 'id', funds: 'id', user_tasks: 'id', bot_users: 'chat_id' };

function memStore() {
  const T = {}; const tb = (n) => T[n] || (T[n] = new Map());
  const match = (r, o) => {
    for (const k in (o.eq || {})) if (String(r[k]) !== String(o.eq[k])) return false;
    for (const k in (o.gt || {})) if (!(Number(r[k]) > Number(o.gt[k]))) return false;
    if (o.search) { const q = o.search.val.toLowerCase(); if (!o.search.cols.some((c) => String(r[c] == null ? '' : r[c]).toLowerCase().includes(q))) return false; }
    return true;
  };
  return {
    kind: 'memory',
    async get(t, id) { const r = tb(t).get(String(id)); return r ? JSON.parse(JSON.stringify(r)) : null; },
    async put(t, row) { const k = String(row[PK[t]]); tb(t).set(k, Object.assign(tb(t).get(k) || {}, JSON.parse(JSON.stringify(row)))); },
    async patch(t, id, f) { const r = tb(t).get(String(id)); if (r) Object.assign(r, f); },
    async del(t, id) { tb(t).delete(String(id)); },
    async find(t, o = {}) {
      let rows = [...tb(t).values()].filter((r) => match(r, o));
      if (o.order) { const [c, d] = o.order.split('.'); rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (d === 'desc' ? -1 : 1)); }
      rows = rows.slice(o.offset || 0, (o.offset || 0) + (o.limit || 1000));
      return JSON.parse(JSON.stringify(rows));
    },
    async activeMiners(limit) { return JSON.parse(JSON.stringify([...tb('app_users').values()].filter((u) => u.data && u.data.mining && u.data.mining.active).slice(0, limit || 500))); },
    async byRef(id, limit) { return JSON.parse(JSON.stringify([...tb('app_users').values()].filter((u) => u.data && u.data.refBy === id).sort((a, b) => b.created - a.created).slice(0, limit || 50))); },
    async count(t, o = {}) { return [...tb(t).values()].filter((r) => match(r, o)).length; },
    async stats() {
      const U = [...tb('app_users').values()], P = [...tb('payouts').values()], D = [...tb('deposits').values()];
      const sum = (a, f) => a.reduce((s, x) => s + Number(f(x)), 0);
      return {
        users: U.length, miners: U.filter((u) => u.data && u.data.mining && u.data.mining.active).length, balance: sum(U, (u) => u.balance), invites: sum(U, (u) => u.invites),
        pendingPayouts: P.filter((p) => p.status === 'pending').length, pendingPayoutAmt: sum(P.filter((p) => p.status === 'pending'), (p) => p.amount),
        paidTotal: sum(P.filter((p) => p.status === 'paid'), (p) => p.amount), pendingDeposits: D.filter((d) => d.status === 'pending').length,
        botUsers: [...tb('bot_users').values()].filter((b) => b.active !== false).length,
      };
    },
  };
}

function sbStore(url, key) {
  const H = { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' };
  const enc = encodeURIComponent;
  async function req(path, opt = {}) {
    const r = await fetch(url + '/rest/v1/' + path, Object.assign({ signal: AbortSignal.timeout(10000) }, opt, { headers: Object.assign({}, H, opt.headers) }));
    if (!r.ok) { const e = new Error('Supabase ' + r.status + ': ' + (await r.text()).slice(0, 200)); e.status = r.status; throw e; }
    return r;
  }
  function qstr(t, o) {
    const p = [];
    for (const k in (o.eq || {})) p.push(k + '=eq.' + enc(o.eq[k]));
    for (const k in (o.gt || {})) p.push(k + '=gt.' + enc(o.gt[k]));
    if (o.search) { const v = '*' + o.search.val.replace(/[,()*%\\]/g, ' ') + '*'; p.push('or=' + enc('(' + o.search.cols.map((c) => c + '.ilike.' + v).join(',') + ')')); }
    return p;
  }
  return {
    kind: 'supabase',
    async get(t, id) { const r = await req(t + '?' + PK[t] + '=eq.' + enc(id) + '&limit=1'); const a = await r.json(); return a[0] || null; },
    async put(t, row) { await req(t + '?on_conflict=' + PK[t], { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) }); },
    async patch(t, id, f) { await req(t + '?' + PK[t] + '=eq.' + enc(id), { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(f) }); },
    async del(t, id) { await req(t + '?' + PK[t] + '=eq.' + enc(id), { method: 'DELETE' }); },
    async find(t, o = {}) {
      const p = qstr(t, o); if (o.select) p.push('select=' + o.select); if (o.order) p.push('order=' + o.order);
      p.push('limit=' + (o.limit || 1000)); if (o.offset) p.push('offset=' + o.offset);
      return (await req(t + '?' + p.join('&'))).json();
    },
    async count(t, o = {}) {
      const p = qstr(t, o); p.push('select=' + PK[t]); p.push('limit=1');
      const r = await req(t + '?' + p.join('&'), { headers: { prefer: 'count=exact' } });
      const m = /\/(\d+)$/.exec(r.headers.get('content-range') || ''); return m ? Number(m[1]) : 0;
    },
    async activeMiners(limit) { return (await req('app_users?data->mining->>active=eq.true&select=*&limit=' + (limit || 500))).json(); },
    async byRef(id, limit) { return (await req('app_users?data->>refBy=eq.' + encodeURIComponent(id) + '&select=id,name,photo,created,invites,refPaid:data->>refPaid&order=created.desc&limit=' + (limit || 50))).json(); },
    async stats() { const r = await req('rpc/admin_stats', { method: 'POST', body: '{}' }); return r.json(); },
  };
}

module.exports = function create(url, key) { return url && key ? sbStore(url.replace(/\/$/, ''), key) : memStore(); };
module.exports.PK = PK;
