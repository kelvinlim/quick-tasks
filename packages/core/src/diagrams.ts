/** Original instruction drawings. These are not the GIFs from Symmetry-Span. */

function box(x: number, y: number, label: string, filled: boolean): string {
  const fill = filled ? "#dc0000" : "#fff";
  const color = filled ? "#fff" : "#111";
  return `<rect x="${x}" y="${y}" width="48" height="48" fill="${fill}" stroke="#111" stroke-width="3"/>
    <text x="${x + 24}" y="${y + 32}" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" fill="${color}">${label}</text>`;
}

export function trailsDiagram(kind: "A" | "B"): string {
  const cells =
    kind === "A"
      ? [
          ["1", true],
          ["2", false],
          ["3", false],
          ["4", false],
        ]
      : [
          ["1", true],
          ["A", false],
          ["2", false],
          ["B", false],
        ];
  const body = cells.map((cell, i) => box(8 + i * 56, 8, cell[0] as string, cell[1] as boolean)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" width="240" height="64" role="img" aria-label="Example squares">${body}</svg>`;
}

export function spatialDiagram(): string {
  let body = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const filled = r === 1 && c === 2;
      body += `<rect x="${4 + c * 28}" y="${4 + r * 28}" width="24" height="24" fill="${filled ? "#dc0000" : "#fff"}" stroke="#111" stroke-width="2"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="160" height="160" role="img" aria-label="Grid with one red square">${body}</svg>`;
}
