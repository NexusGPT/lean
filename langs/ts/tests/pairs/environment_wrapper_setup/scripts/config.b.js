'use strict';
const baseConfig = require('./config.base');
module.exports = Object.assign({}, baseConfig, { modulePathIgnorePatterns: [...baseConfig.modulePathIgnorePatterns, '/b/'] });
