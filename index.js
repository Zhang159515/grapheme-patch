'use strict';
const api = require('./javascript/diff_match_patch_uncompressed.js');
module.exports = api.diff_match_patch;
module.exports.diff_match_patch = api.diff_match_patch;
module.exports.DIFF_DELETE = api.DIFF_DELETE;
module.exports.DIFF_EQUAL = api.DIFF_EQUAL;
module.exports.DIFF_INSERT = api.DIFF_INSERT;
