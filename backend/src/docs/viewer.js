(async () => {
  const root = document.getElementById('root');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const spec = await (await fetch('openapi.json')).json();
  const groups = {};
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) (groups[op.tags[0]] ||= []).push({ path, method, op });
  }
  const props = (schema) => Object.entries(schema?.properties || {}).map(([k, v]) =>
    `<li><code>${esc(k)}</code> <small>${esc(v.type || 'any')}${schema.required?.includes(k) ? ', required' : ''}${v.enum ? `, one of ${esc(v.enum.join(' | '))}` : ''}${v.maxLength ? `, max ${v.maxLength}` : ''}</small></li>`).join('');
  const params = (op) => op.parameters.map((p) => `<li><code>${esc(p.name)}</code> <small>${p.in}${p.required ? ', required' : ''}, ${esc(p.schema.type || 'any')}</small></li>`).join('');
  root.innerHTML = `<h1>${esc(spec.info.title)}</h1><p>${esc(spec.info.description)}</p><p>Base URL: <code>${esc(spec.servers[0].url)}</code>. Send <code>Authorization: Bearer &lt;accessToken&gt;</code> where required. OpenAPI JSON: <a href="openapi.json">openapi.json</a></p>` +
    Object.entries(groups).sort().map(([tag, ops]) => `<h2>${esc(tag)}</h2>` + ops.map(({ path, method, op }) => {
      const body = op.requestBody?.content?.['application/json']?.schema;
      return `<details><summary><b class="m ${method}">${method.toUpperCase()}</b> <code>${esc(path)}</code> ${op['x-access'] === 'public' ? '' : '<span class="lock">locked</span>'}</summary>
        <p>${esc(op.description || (op['x-access'] === 'public' ? 'Public endpoint' : ''))}</p>
        ${op.parameters.length ? `<h4>Parameters</h4><ul>${params(op)}</ul>` : ''}
        ${body ? `<h4>JSON body</h4><ul>${props(body)}</ul>` : ''}${op.requestBody?.content?.['multipart/form-data'] ? '<h4>Multipart form</h4><p>File field: <code>file</code></p>' : ''}</details>`;
    }).join('')).join('');
})();
