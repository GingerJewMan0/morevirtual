const instructions: Readonly<Record<string,string>> = Object.freeze({
    "corto": "Responde de forma breve y directa, sin omitir matices o advertencias necesarias.",
    "normal": "Responde con una explicacion equilibrada y suficiente.",
    "largo": "Ofrece una explicacion detallada y estructurada, sin inventar referencias."
});

export function responseLengthInstruction(length: unknown, legacyStyle?: unknown): string {
    const candidate = length === undefined ? legacyStyle : length;
    return typeof candidate === 'string' && Object.prototype.hasOwnProperty.call(instructions, candidate)
        ? instructions[candidate]
        : instructions.normal;
}
