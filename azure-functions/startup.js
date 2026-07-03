// Resolve TypeScript path aliases (@shared/*) that tsc leaves unresolved at runtime.
const path = require('path');
const Module = require('module');
const orig = Module._resolveFilename.bind(Module);
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith('@shared/')) {
    return orig(path.join(__dirname, 'dist/shared/' + request.slice('@shared/'.length)), parent, isMain, options);
  }
  return orig(request, parent, isMain, options);
};
require('./dist/index.js');
