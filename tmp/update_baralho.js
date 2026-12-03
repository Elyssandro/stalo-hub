const fs = require('fs');
let html = fs.readFileSync('public/studios/stalo-baralho.html', 'utf8');

const vectorPrintCode = `$('#print').onclick = async () => {
  let btn = $('#print'), old = btn.textContent;
  btn.textContent = 'Gerando PDF Vetorial...';
  btn.disabled = true;
  try {
    const { jsPDF } = window.jspdf;
    let ids = visible();
    let pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [58, 89] });
    const scaleX = 58 / 164.4094;
    const scaleY = 89 / 252.2835;

    const parseSvgPathToJspdf = (d) => {
      if (!d) return [];
      const tokens = d.match(/[a-df-z][^a-df-z]*/ig) || [];
      let ops = [];
      let curX = 0, curY = 0;
      for (let token of tokens) {
        let cmd = token[0];
        let nums = (token.substring(1).match(/-?[0-9]*\\.?[0-9]+/g) || []).map(Number);
        let type = cmd.toLowerCase();
        let isRel = cmd === cmd.toLowerCase();
        if (type === 'm') {
          for (let i = 0; i < nums.length; i += 2) {
            let x = isRel ? curX + nums[i] : nums[i];
            let y = isRel ? curY + nums[i+1] : nums[i+1];
            ops.push({ op: i === 0 ? 'm' : 'l', c: [x, y] });
            curX = x; curY = y;
          }
        } else if (type === 'l') {
          for (let i = 0; i < nums.length; i += 2) {
            let x = isRel ? curX + nums[i] : nums[i];
            let y = isRel ? curY + nums[i+1] : nums[i+1];
            ops.push({ op: 'l', c: [x, y] });
            curX = x; curY = y;
          }
        } else if (type === 'h') {
          for (let n of nums) {
            let x = isRel ? curX + n : n;
            ops.push({ op: 'l', c: [x, curY] });
            curX = x;
          }
        } else if (type === 'v') {
          for (let n of nums) {
            let y = isRel ? curY + n : n;
            ops.push({ op: 'l', c: [curX, y] });
            curY = y;
          }
        } else if (type === 'c') {
          for (let i = 0; i < nums.length; i += 6) {
            let x1 = isRel ? curX + nums[i] : nums[i];
            let y1 = isRel ? curY + nums[i+1] : nums[i+1];
            let x2 = isRel ? curX + nums[i+2] : nums[i+2];
            let y2 = isRel ? curY + nums[i+3] : nums[i+3];
            let x = isRel ? curX + nums[i+4] : nums[i+4];
            let y = isRel ? curY + nums[i+5] : nums[i+5];
            ops.push({ op: 'c', c: [x1, y1, x2, y2, x, y] });
            curX = x; curY = y;
          }
        } else if (type === 'z') {
          ops.push({ op: 'h', c: [] });
        }
      }
      return ops;
    };

    const parseColor = (colStr) => {
      if (!colStr || colStr === 'none') return null;
      if (colStr.startsWith('#')) {
        let hex = colStr.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c=>c+c).join('');
        let r = parseInt(hex.substring(0,2), 16) || 0;
        let g = parseInt(hex.substring(2,4), 16) || 0;
        let b = parseInt(hex.substring(4,6), 16) || 0;
        return [r, g, b];
      }
      return [0, 0, 0];
    };

    for (let idx = 0; idx < ids.length; idx++) {
      let i = ids[idx];
      if (idx > 0) pdf.addPage([58, 89], 'portrait');
      let svg = make(i);
      let elements = svg.querySelectorAll('rect, path, circle, ellipse, text');
      for (let el of elements) {
        let tag = el.tagName.toLowerCase();
        let fill = parseColor(el.getAttribute('fill'));
        let stroke = parseColor(el.getAttribute('stroke'));
        if (fill) pdf.setFillColor(fill[0], fill[1], fill[2]);
        if (stroke) pdf.setDrawColor(stroke[0], stroke[1], stroke[2]);

        pdf.saveGraphicsState();
        if (tag === 'rect') {
          let x = parseFloat(el.getAttribute('x') || '0') * scaleX;
          let y = parseFloat(el.getAttribute('y') || '0') * scaleY;
          let w = parseFloat(el.getAttribute('width') || '0') * scaleX;
          let h = parseFloat(el.getAttribute('height') || '0') * scaleY;
          if (fill && stroke) pdf.rect(x, y, w, h, 'FD');
          else if (fill) pdf.rect(x, y, w, h, 'F');
          else if (stroke) pdf.rect(x, y, w, h, 'S');
        } else if (tag === 'circle') {
          let cx = parseFloat(el.getAttribute('cx') || '0') * scaleX;
          let cy = parseFloat(el.getAttribute('cy') || '0') * scaleY;
          let r = parseFloat(el.getAttribute('r') || '0') * scaleX;
          pdf.circle(cx, cy, r, fill && stroke ? 'FD' : fill ? 'F' : 'S');
        } else if (tag === 'path') {
          let d = el.getAttribute('d');
          if (d) {
            let ops = parseSvgPathToJspdf(d);
            for (let op of ops) {
              op.c = op.c.map((val, k) => val * (k % 2 === 0 ? scaleX : scaleY));
            }
            if (ops.length > 0) {
              try {
                pdf.path(ops);
                if (fill && stroke) pdf.fillStroke();
                else if (fill) pdf.fill();
                else if (stroke) pdf.stroke();
              } catch (err) {}
            }
          }
        } else if (tag === 'text') {
          let x = parseFloat(el.getAttribute('x') || '0') * scaleX;
          let y = parseFloat(el.getAttribute('y') || '0') * scaleY;
          let txt = el.textContent || '';
          let fs = parseFloat(el.getAttribute('font-size') || '12') * scaleX;
          pdf.setFontSize(fs);
          if (fill) pdf.setTextColor(fill[0], fill[1], fill[2]);
          pdf.text(txt, x, y);
        }
        pdf.restoreGraphicsState();
      }
    }

    pdf.save(\`Stalo_Baralho_Vector_\${ids.length}_cartas.pdf\`);
    let st = $('#status');
    if (st) st.textContent = \`PDF 100% vetorial gerado com sucesso (\${ids.length} cartas).\`;
  } catch (err) {
    console.error('Erro ao gerar PDF vetorial:', err);
    alert('Erro ao gerar PDF vetorial.');
  } finally {
    btn.textContent = old;
    btn.disabled = false;
  }
};`;

const startIdx = html.indexOf("$('print').onclick=");
if (startIdx !== -1) {
  let braceCount = 0;
  let curr = startIdx;
  while(curr < html.length) {
    if (html[curr] === '{') braceCount++;
    if (html[curr] === '}') {
      braceCount--;
      if (braceCount === 0) {
        curr++;
        break;
      }
    }
    curr++;
  }
  html = html.substring(0, startIdx) + vectorPrintCode + html.substring(curr);
  fs.writeFileSync('public/studios/stalo-baralho.html', html, 'utf8');
  console.log('Vector print handler successfully injected!');
} else {
  console.log('Error: print.onclick not found');
}
