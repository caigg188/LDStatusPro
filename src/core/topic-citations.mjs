// Require a separator between floors so streaming, incomplete citations parse predictably.
const floor = String.raw`\d+(?:\s*楼)?`;
const group = String.raw`(第\s*${floor}(?:\s*[,，、]\s*(?:第\s*)?${floor})*\s*)`;
export const citationGroup = new RegExp(String.raw`\[${group}\]|【${group}】`, 'g');
