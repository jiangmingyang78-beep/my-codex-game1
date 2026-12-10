const simulation = /^src\/frontend\/src\/(?:(?:core|systems)\/|features\/[^/]+\/sim\/)/;
const hotName = /^(?:tick|update|step)(?:$|[A-Z0-9_])/;
const functions = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

function propertyName(node, computed) {
  if (computed) return node?.type === "Literal" ? node.value : undefined;
  return node?.type === "Identifier" ? node.name : node?.value;
}

function functionName(node, parent) {
  if (parent?.type === "VariableDeclarator") return parent.id.name;
  if (parent?.type === "MethodDefinition" || parent?.type === "Property")
    return propertyName(parent.key, parent.computed);
  return node.id?.name;
}

function memberName(node) {
  return node?.type === "MemberExpression" ? propertyName(node.property, node.computed) : undefined;
}

function consoleObject(node) {
  return (node.type === "Identifier" && node.name === "console") ||
    (memberName(node) === "console" && node.object.type === "Identifier" &&
      ["globalThis", "window", "global", "self"].includes(node.object.name));
}

function passthrough(node, binding) {
  while (["TSAsExpression", "TSNonNullExpression", "TSTypeAssertion"].includes(node.type))
    node = node.expression;
  return node.type === "Identifier" && binding?.type === "Identifier" && node.name === binding.name;
}

export function inspectSource(program, file) {
  const inSimulation = simulation.test(file);
  const diagnostics = [];

  function visit(node, parent, hot) {
    if (functions.has(node.type)) hot = inSimulation && hotName.test(functionName(node, parent) ?? "");
    if (node.type === "CatchClause") {
      const [first, ...rest] = node.body.body;
      if (!first) diagnostics.push({ rule: "empty-catch", start: node.start });
      else if (!rest.length && first.type === "ThrowStatement" && passthrough(first.argument, node.param))
        diagnostics.push({ rule: "rethrow-catch", start: node.start });
    }
    if (node.type === "CallExpression") {
      const callee = node.callee;
      const method = memberName(callee);
      if (method === "log" && consoleObject(callee.object))
        diagnostics.push({ rule: "console-log", start: node.start });
      if (hot && (method === "map" || method === "filter"))
        diagnostics.push({ rule: "hot-array", start: node.start, method });
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const entry of child) if (entry?.type) visit(entry, node, hot);
      } else if (child?.type) visit(child, node, hot);
    }
  }

  visit(program, null, false);
  return diagnostics;
}
