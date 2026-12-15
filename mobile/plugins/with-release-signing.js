// Config plugin: ký bản release bằng khoá upload trong mobile/credentials/keystore.properties
// (thay cho khoá debug mà Expo để mặc định). Thiếu file thì giữ nguyên.
const { withAppBuildGradle } = require("expo/config-plugins");

const MARK = "// studylocket-release-signing";

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes(MARK)) return cfg;

    g = g.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        ${MARK}
        release {
            def propsFile = new File(rootDir, "../credentials/keystore.properties")
            if (propsFile.exists()) {
                def props = new Properties()
                propsFile.withInputStream { props.load(it) }
                storeFile = new File(rootDir, "../credentials/" + props["storeFile"])
                storePassword = props["storePassword"]
                keyAlias = props["keyAlias"]
                keyPassword = props["keyPassword"]
            }
        }`,
    );
    // Trong buildTypes.release, Expo trỏ signingConfig về debug: đổi sang release nếu có khoá
    g = g.replace(
      /(release\s*\{[^}]*?)signingConfig\s*=?\s*signingConfigs\.debug/,
      `$1signingConfig = new File(rootDir, "../credentials/keystore.properties").exists() ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = g;
    return cfg;
  });
};
