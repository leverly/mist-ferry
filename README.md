# 奇奇探险记

为小学生设计的第一人称英语探险网页游戏，建议横屏游玩。进度仅在本轮保留。

- [第一集《雾里的末班船》](https://leverly.github.io/mist-ferry/)　扮演小猿瞭望员奇奇，跟随水獭船长 Finn，接上兔子姐弟 Dot 和 Pip，在鸭妈妈 Rue 的帮助下寻找点灯人 Ember。
- [第二集《那条鱼有一万条尾巴》](https://leverly.github.io/mist-ferry/sea.html)　跟皮普潜入鱼群，拖动探照灯找月牙尾巴、渔网和缝隙，敲响舷窗，驾驶潜艇带领鱼群穿过沉船。

## 打开方式

使用支持 WebGL 2 的桌面浏览器打开 dist/Mist-Ferry.html。iPad 建议用 Safari 访问 HTTPS 网页。两集的旁白、角色对白和日志重听均为英语。默认显示中文提示。切换至英语挑战模式后，需要时可点“看中文”查看文字。口语输入依赖浏览器提供的语音识别服务，使用麦克风时浏览器可能将声音发给其语音服务。可以全程点选台词。口语采用关键词判断。

## 操作

拖动查看周围，点击发光圆圈互动。掌舵时按住屏幕箭头、A / D 或左右方向键，保持鸭群在前方中央，跟过五段航道。对话可点选、按数字键或使用麦克风。R 重听，M 开始或取消语音输入，Esc 暂停和继续。点击左上方的航海日志或按 Q 回顾线索，点选已解锁的线索可重听原话。

灯会后返航和沉船潜航时，按住 W 或 ↑ 开船，松开停车。行驶时按 A / D 或 ← / → 掌舵。鼠标和触屏可以按住「前进」左右拖动，也可以一手按住「前进」、另一手按方向键。第一集听船长的口令穿过光环可以点星加速。抵达月牙港后，在第二集预告中观察银色巨鱼，告诉皮普看见了多少条尾巴。[从船舵开始](https://leverly.github.io/mist-ferry/?ride) 或 [从灯会开始](https://leverly.github.io/mist-ferry/?finale)，结算后选择“再玩一次”会从首站登船。

## 运行和构建

在装有 Node 22 或 24、npm 和 Python 3 的电脑上，在源码目录运行以下命令。

```sh
npm ci
npm run build
npm start
```

本机开发入口为 http://localhost:4173/ 和 http://localhost:4173/sea.html 。构建后的 dist/index.html 和 dist/sea.html 各自包含 Three.js 和一集完整游戏。将两者一起放入 gh-pages 分支根目录发布，保留 .nojekyll。dist/Mist-Ferry.html 是第一集的同内容副本。

在 Chromium 提供本地 CDP 端口 29229 时，运行 node verify.mjs 和 node touch.mjs 可分别检查开发版键盘路径和构建版模拟触控路径。

第二集构建后运行 `node verify-sea.mjs` 和 `node verify-sea.mjs --touch`，分别检查键鼠与模拟触控通关、重玩和配音覆盖。

## 制作说明

| 文件 | 内容 |
| --- | --- |
| cast.js | 两集共用的角色名字、性格、模型标识、英语音色和基础语速 |
| art.js | animal、face、cap 制作原创角色与骨骼分组动画，lantern、glow 制作灯具和光晕 |
| world.js | boat、wheel、island、river、bridge、house、pine 搭建场景，atmosphere 绘制天空、水波和萤火虫 |
| ride.js、preview.js | 返航航道、光环判定、跃浪与第二集海底预告 |
| icons.js、style.css | 操作图形和自适应界面，使用设备字体 |
| sound.js、voices.js | Web Audio 播放预制配音、合成音效和伴奏，音量驱动口型 |
| atlas.js | 六站航线图、角色头像和任务点亮 |
| lesson.js | 六幕英文台词、互动目标、镜头和回答规则 |
| voyage.js、main.js | 航程状态、相机切换、操作和教学反馈 |
| sea.js、sea-lesson.js | 第二集六站任务、语音答题、重听和驾驶输入 |
| sea-world.js、sea-fish.js、sea-reef.js、sea-course.js | 潜艇视角、鱼群、珊瑚、舷窗和沉船航道，复用第一集的角色、手部、船舵与镜头效果 |

英语配音使用 Kokoro 预生成。修改台词后，在装有 kokoro-onnx、NumPy 和 FFmpeg 的环境中运行 `python record.py 模型目录`（第一集）或 `python record.py 模型目录 sea`（第二集），目录中应包含 kokoro-v1.0.onnx 和 voices-v1.0.bin。常规构建直接使用已生成的配音。Three.js 使用 MIT 许可证，许可文本包含在单文件构建中。
