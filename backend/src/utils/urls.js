// Allowed link/image targets: same-site paths or http(s). Blocks javascript:, data: etc.
exports.LINK_PATTERN = /^(\/(?!\/)[^\s]*|https?:\/\/[^\s]+)$/;
exports.IMAGE_PATTERN = /^(\/uploads\/[^\s]+|https?:\/\/[^\s]+)$/;
