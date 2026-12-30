(() => {
  const demo = document.getElementById('cantor');
  if (!demo) return;

  const en = document.documentElement.lang.startsWith('en');
  const dotLabels = en ? ['Empty', 'Solid'] : ['空心', '实心'];
  const table = demo.querySelector('table');
  const shuffle = demo.querySelector('[data-shuffle]');
  const hint = demo.querySelector('.cantor-hint');
  const rows = [
    [0, 1, 1, 0, 1],
    [1, 1, 0, 1, 0],
    [1, 0, 1, 1, 1],
    [0, 1, 0, 0, 1],
    [1, 0, 1, 1, 0],
  ];

  function addLabel(row, label, scope) {
    const cell = document.createElement('th');
    cell.scope = scope;
    cell.textContent = label;
    row.append(cell);
  }

  const head = table.createTHead().insertRow();
  head.insertCell();
  rows.forEach((_, i) => addLabel(head, i + 1, 'col'));
  const body = table.createTBody();
  function setTabStop(button) {
    const previous = body.querySelector('[tabindex="0"]');
    if (previous) previous.tabIndex = -1;
    button.tabIndex = 0;
  }

  const buttons = rows.map((values, i) => {
    const row = body.insertRow();
    addLabel(row, 'A' + '₁₂₃₄₅'[i], 'row');
    return values.map((_, j) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.setAttribute('aria-label', en
        ? `Row ${i + 1}, column ${j + 1}`
        : `第 ${i + 1} 行，第 ${j + 1} 列`);
      if (i === j) button.className = 'on-diagonal';
      button.addEventListener('click', () => {
        rows[i][j] = 1 - rows[i][j];
        render(i, i === j);
      });
      button.addEventListener('focus', () => setTabStop(button));
      row.insertCell().append(button);
      return button;
    });
  });
  const result = table.createTFoot().insertRow();
  addLabel(result, 'D', 'row');
  const dots = rows.map(() => result.insertCell());

  // Keep the board to one Tab stop. Arrow keys move between dots.
  const steps = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
  body.addEventListener('keydown', event => {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const cell = event.target.closest('td');
    const row = cell.parentElement.sectionRowIndex;
    const column = cell.cellIndex - 1;
    buttons[row + step[0]]?.[column + step[1]]?.focus();
  });

  function diagonalSet() {
    return rows.map((row, i) => 1 - row[i]);
  }

  function render(active, flipped) {
    const diagonal = diagonalSet();
    rows.forEach((row, i) => {
      body.rows[i].classList.toggle('is-current', i === active);
      buttons[i].forEach((button, j) => {
        button.setAttribute('aria-pressed', String(Boolean(row[j])));
      });
      dots[i].classList.toggle('is-solid', Boolean(diagonal[i]));
      dots[i].classList.toggle('is-current', i === active);
      dots[i].textContent = dotLabels[diagonal[i]];
    });

    const number = active + 1;
    if (flipped) {
      const solid = rows[active][active];
      hint.textContent = en
        ? `Both dots in column ${number} flipped. Row ${number} still differs from D.`
        : `第 ${number} 行第 ${number} 个点${solid ? '亮' : '灭'}了，D 的第 ${number} 个点就${solid ? '灭' : '亮'}了。`;
      return;
    }
    const differences = rows[active].filter((bit, j) => bit !== diagonal[j]).length;
    hint.textContent = en
      ? `Row ${number} differs in ${differences} ${differences === 1 ? 'spot' : 'spots'}. Try column ${number}.`
      : `第 ${number} 行还差 ${differences} 个点。点一下第 ${number} 列试试。`;
  }

  shuffle.addEventListener('click', () => {
    for (const row of rows) {
      for (let j = 0; j < row.length; j++) row[j] = Math.round(Math.random());
    }
    // Start one dot away from a match, keeping the diagonal intact.
    const active = Math.floor(Math.random() * rows.length);
    const target = diagonalSet();
    target[active] = rows[active][active];
    rows[active] = target;
    setTabStop(buttons[active][active]);
    render(active, false);
  });

  setTabStop(buttons[2][2]);
  render(2, false);
  table.hidden = false;
  shuffle.hidden = false;
})();
