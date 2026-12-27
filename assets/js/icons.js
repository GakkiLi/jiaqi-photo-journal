// Author: Jiaqi LI
// Minimal Lucide 0.468.0 icon subset (ISC License, see vendor/lucide-0.468.0.min.js.LICENSE).
window.lucide = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const icons = {
    'globe': [['circle',{cx:'12',cy:'12',r:'10'}],['path',{d:'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'}],['path',{d:'M2 12h20'}]],
    'arrow-up-right': [['path',{d:'M7 7h10v10'}],['path',{d:'M7 17 17 7'}]],
    'x': [['path',{d:'M18 6 6 18'}],['path',{d:'m6 6 12 12'}]],
    'map-pin': [['path',{d:'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0'}],['circle',{cx:'12',cy:'10',r:'3'}]],
    'image-off': [['line',{x1:'2',x2:'22',y1:'2',y2:'22'}],['path',{d:'M10.41 10.41a2 2 0 1 1-2.83-2.83'}],['line',{x1:'13.5',x2:'6',y1:'13.5',y2:'21'}],['line',{x1:'18',x2:'21',y1:'12',y2:'15'}],['path',{d:'M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59'}],['path',{d:'M21 15V5a2 2 0 0 0-2-2H9'}]],
    'layout-grid': [['rect',{width:'7',height:'7',x:'3',y:'3',rx:'1'}],['rect',{width:'7',height:'7',x:'14',y:'3',rx:'1'}],['rect',{width:'7',height:'7',x:'14',y:'14',rx:'1'}],['rect',{width:'7',height:'7',x:'3',y:'14',rx:'1'}]],
    'calendar-days': [['path',{d:'M8 2v4'}],['path',{d:'M16 2v4'}],['rect',{width:'18',height:'18',x:'3',y:'4',rx:'2'}],['path',{d:'M3 10h18'}],['path',{d:'M8 14h.01'}],['path',{d:'M12 14h.01'}],['path',{d:'M16 14h.01'}],['path',{d:'M8 18h.01'}],['path',{d:'M12 18h.01'}],['path',{d:'M16 18h.01'}]],
    'scan-search': [['path',{d:'M3 7V5a2 2 0 0 1 2-2h2'}],['path',{d:'M17 3h2a2 2 0 0 1 2 2v2'}],['path',{d:'M21 17v2a2 2 0 0 1-2 2h-2'}],['path',{d:'M7 21H5a2 2 0 0 1-2-2v-2'}],['circle',{cx:'12',cy:'12',r:'3'}],['path',{d:'m16 16-1.9-1.9'}]],
    'arrow-right': [['path',{d:'M5 12h14'}],['path',{d:'m12 5 7 7-7 7'}]],
    'arrow-left': [['path',{d:'m12 19-7-7 7-7'}],['path',{d:'M19 12H5'}]],
    'arrow-up': [['path',{d:'m5 12 7-7 7 7'}],['path',{d:'M12 19V5'}]],
    'arrow-down': [['path',{d:'M12 5v14'}],['path',{d:'m19 12-7 7-7-7'}]],
    'search': [['circle',{cx:'11',cy:'11',r:'8'}],['path',{d:'m21 21-4.3-4.3'}]],
    'plus': [['path',{d:'M5 12h14'}],['path',{d:'M12 5v14'}]],
    'minus': [['path',{d:'M5 12h14'}]],
    'scan': [['path',{d:'M3 7V5a2 2 0 0 1 2-2h2'}],['path',{d:'M17 3h2a2 2 0 0 1 2 2v2'}],['path',{d:'M21 17v2a2 2 0 0 1-2 2h-2'}],['path',{d:'M7 21H5a2 2 0 0 1-2-2v-2'}]],
    'zoom-in': [['circle',{cx:'11',cy:'11',r:'8'}],['line',{x1:'21',x2:'16.65',y1:'21',y2:'16.65'}],['line',{x1:'11',x2:'11',y1:'8',y2:'14'}],['line',{x1:'8',x2:'14',y1:'11',y2:'11'}]],
    'zoom-out': [['circle',{cx:'11',cy:'11',r:'8'}],['line',{x1:'21',x2:'16.65',y1:'21',y2:'16.65'}],['line',{x1:'8',x2:'14',y1:'11',y2:'11'}]],
    'mail': [['rect',{width:'20',height:'16',x:'2',y:'4',rx:'2'}],['path',{d:'m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'}]],
    'instagram': [['rect',{width:'20',height:'20',x:'2',y:'2',rx:'5',ry:'5'}],['path',{d:'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z'}],['line',{x1:'17.5',x2:'17.51',y1:'6.5',y2:'6.5'}]],
    'github': [['path',{d:'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4'}],['path',{d:'M9 18c-4.51 2-5-2-7-2'}]],
    'message-circle': [['path',{d:'M7.9 20A9 9 0 1 0 4 16.1L2 22Z'}]],
    'copy': [['rect',{width:'14',height:'14',x:'8',y:'8',rx:'2',ry:'2'}],['path',{d:'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'}]],
    'link-2': [['path',{d:'M9 17H7A5 5 0 0 1 7 7h2'}],['path',{d:'M15 7h2a5 5 0 1 1 0 10h-2'}],['line',{x1:'8',x2:'16',y1:'12',y2:'12'}]],
    'check': [['path',{d:'M20 6 9 17l-5-5'}]],
    'book-open-text': [['path',{d:'M12 7v14'}],['path',{d:'M16 12h2'}],['path',{d:'M16 8h2'}],['path',{d:'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'}],['path',{d:'M6 12h2'}],['path',{d:'M6 8h2'}]],
    'chevron-left': [['path',{d:'m15 18-6-6 6-6'}]],
    'chevron-right': [['path',{d:'m9 18 6-6-6-6'}]],
    'image-down': [['path',{d:'M10.3 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10l-3.1-3.1a2 2 0 0 0-2.814.014L6 21'}],['path',{d:'m14 19 3 3v-5.5'}],['path',{d:'m17 22 3-3'}],['circle',{cx:'9',cy:'9',r:'2'}]],
    'list-ordered': [['path',{d:'M10 12h11'}],['path',{d:'M10 18h11'}],['path',{d:'M10 6h11'}],['path',{d:'M4 10h2'}],['path',{d:'M4 6h1v4'}],['path',{d:'M6 18H4c0-1 2-2 2-3s-1-1.5-2-1'}]],
    'map': [['path',{d:'M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z'}],['path',{d:'M15 5.764v15'}],['path',{d:'M9 3.236v15'}]],
    'house': [['path',{d:'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8'}],['path',{d:'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'}]],
    'camera': [['path',{d:'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'}],['circle',{cx:'12',cy:'13',r:'3'}]],
    'user': [['path',{d:'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'}],['circle',{cx:'12',cy:'7',r:'4'}]],
    'orbit': [['circle',{cx:'12',cy:'12',r:'3'}],['circle',{cx:'19',cy:'5',r:'2'}],['circle',{cx:'5',cy:'19',r:'2'}],['path',{d:'M10.4 21.9a10 10 0 0 0 9.941-15.416'}],['path',{d:'M13.5 2.1a10 10 0 0 0-9.841 15.416'}]],
    'lock-keyhole': [['circle',{cx:'12',cy:'16',r:'1'}],['rect',{x:'3',y:'10',width:'18',height:'12',rx:'2'}],['path',{d:'M7 10V7a5 5 0 0 1 10 0v3'}]]
  };

  function createIcons(root = document) {
    root.querySelectorAll('[data-lucide]').forEach(node => {
      if (node.tagName.toLowerCase() === 'svg') return;
      const name = node.getAttribute('data-lucide');
      const shapes = icons[name];
      if (!shapes) return;
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('xmlns', SVG_NS);
      svg.setAttribute('width', '24');
      svg.setAttribute('height', '24');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      for (const attr of node.attributes) {
        if (attr.name === 'class') continue;
        svg.setAttribute(attr.name, attr.value);
      }
      const existingClass = node.getAttribute('class');
      svg.setAttribute('class', ['lucide', `lucide-${name}`, existingClass].filter(Boolean).join(' '));
      for (const [tag, attrs] of shapes) {
        const child = document.createElementNS(SVG_NS, tag);
        for (const [key, value] of Object.entries(attrs)) child.setAttribute(key, value);
        svg.append(child);
      }
      node.replaceWith(svg);
    });
  }

  return { createIcons };
})();
window.lucide.createIcons();
