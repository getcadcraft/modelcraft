---
title: 按键和鼠标操作
summary: ModelCraft 中的每个键盘快捷键、鼠标操作、触控板手势和触摸手势，按用途分组列出。
keywords: 键盘, 快捷键, 按键, 热键, 鼠标, 触控板, 触摸, 手势, 速查表, ctrl, 命令, 方向键
from: 5d93b4cf
---

以下是推拉式按键，即 ModelCraft 默认使用的按键。另一种风格请参见下方的[建模器式按键](topic:keyboard#modeler-keys)以及[ModelCraft 设置](topic:settings)。

当3D视图或工具栏按钮获得焦点时，快捷键才会生效。若刚在面板输入框中输入内容，或在{{ui:Style}}中更改了列表，请先点击3D视图，否则按键会发送到该输入框。关于各电脑上按键的写法，请参见[按键、鼠标和触控板](common:keys)。

## 工具

| 按键 | 工具 |
|---|---|
| {{key:Space}} | {{ui:Select}} |
| {{key:L}} | {{ui:Line}} |
| {{key:R}} | {{ui:Rectangle}} |
| {{key:C}} | {{ui:Circle}} |
| {{key:N}} | {{ui:Polygon}} |
| {{key:A}} | {{ui:Arc}} |
| {{key:F}} | {{ui:Offset}} |
| {{key:B}} | {{ui:Paint}} |
| {{key:P}} | {{ui:Push/pull}} |
| {{key:M}} | {{ui:Move}} |
| {{key:Q}} | {{ui:Rotate}} |
| {{key:S}} | {{ui:Scale}} |
| {{key:E}} | {{ui:Eraser}} |
| {{key:T}} | {{ui:Tape}}测量 |
| {{key:D}} | {{ui:Dimension}} |
| {{key:O}} | {{ui:Orbit}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

工具字母仅在不按修饰键时有效：{{key:Shift}}加字母无效，但下面两项除外。

## 模型和文件

| 按键 | 作用 |
|---|---|
| {{key:G}} | 由所选内容创建组件 |
| {{key:Shift+G}} | 由所选内容创建群组 |
| {{key:Shift+Z}} | 范围缩放（整个模型） |
| {{key:Mod+Z}} | 撤销 |
| {{key:Mod+Y}}或{{key:Mod+Shift+Z}} | 重做 |
| {{key:Mod+S}} | 保存（下载`.modelcraft`文件） |
| {{key:Mod+O}} | 打开模型 |
| {{key:Mod+A}} | 全选（若打开了群组，则只选择该群组内的内容） |
| {{key:Mod+C}} | 复制所选内容 |
| {{key:Mod+X}} | 剪切所选内容 |
| {{key:Mod+V}} | 粘贴：副本跟随指针移动，单击即可放置 |
| {{key:Mod+Shift+V}} | 原位粘贴（粘贴到复制的原位置） |
| {{key:Mod+D}} | 创建副本：副本跟随指针移动，单击即可放下 |
| {{key:Delete}}或{{key:Backspace}} | 删除所选内容 |
| {{key:PageDown}} / {{key:PageUp}} | 下一个 / 上一个场景 |
| {{key:F1}} | 打开或关闭本帮助（也可点击应用栏中的{{ui:Help}}；在帮助中按{{key:Esc}}可关闭它） |
| {{key:Ctrl+Shift+F}} | 屏幕模式：全屏，然后隐藏栏，然后恢复正常（Mac 上同样使用 Control 键） |

{{ui:File}}菜单（以及菜单样式中的{{ui:Help}}菜单）还包含{{ui:About ModelCraft}}，它会显示当前运行的版本和版本类型、应用页面的链接，以及{{ui:Report a problem}}按钮；命令面板也能找到它。

## Esc

每按一次{{key:Esc}}，退出一级：

1. 取消工具正在进行的操作（正在绘制的直线、推拉或移动）。所有内容都会恢复原状。
2. 切换到{{ui:Select}}。
3. 清除选择。
4. 关闭正在编辑的群组。

它还会停止场景播放。在数值框中，{{key:Esc}}会清除已输入的内容并返回视图。

## 工具工作时

| 按键 | 作用 |
|---|---|
| 数字，或 `. , - ' " [ < * /` 之一 | 开始在数值框中输入 |
| {{key:Enter}} | 应用在数值框中输入的内容 |
| {{key:Right}} | 锁定到红轴（再次按下可解锁） |
| {{key:Left}} | 锁定到绿轴 |
| {{key:Up}} | 锁定到蓝轴 |
| {{key:Down}} | 锁定为平行于第一次单击前最后悬停的边 |
| 按住{{key:Shift}} | 按住期间保持当前捕捉到的方向 |
| {{key:Ctrl}}、{{key:Mod}}或{{key:Alt}}（移动时） | 在移动与复制之间切换 |

方向键锁定可在{{ui:Line}}、{{ui:Rectangle}}、{{ui:Circle}}、{{ui:Polygon}}、{{ui:Move}}、{{ui:Scale}}以及{{ui:Tape}}（从某点测量时）中使用，且需在第一次单击之后。{{ui:Push/pull}}始终沿面的方向移动，没有锁定功能。在{{ui:Rotate}}中，第一次单击之后按方向键会显示“已锁定”消息，但不会改变旋转角度。

## 其他时候的方向键

当没有工具正在进行操作时，方向键用于移动相机：

| 按键 | 作用 |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | 环绕 |
| {{key:Shift}}加方向键 | 平移 |

## 鼠标

| 操作 | 作用 |
|---|---|
| 单击 | 使用当前工具 |
| 按下、拖动、松开 | 与两次单击相同（用于绘图工具）；框选（用于{{ui:Select}}）；沿途擦除（用于{{ui:Eraser}}） |
| 双击 | {{ui:Select}}：选中面及其边，选中边及其面，打开群组；点击空白处则关闭群组。{{ui:Push/pull}}：重复上一次的距离 |
| 三击 | {{ui:Select}}：选中所有相连的内容 |
| {{key:Shift}}+单击 | {{ui:Select}}：切换加入或移出选择 |
| {{key:Mod}}+单击 | {{ui:Select}}：加入选择 |
| {{key:Shift}}+{{key:Mod}}+单击 | {{ui:Select}}：移出选择 |
| 按住中键拖动 | 环绕，适用于任何工具 |
| {{key:Shift}}+按住中键拖动 | 平移，适用于任何工具 |
| 按住右键拖动 | 平移，适用于任何工具 |
| 滚轮 | 朝指针方向缩放 |

没有右键菜单。

## 触控板

双指滑动的作用取决于{{ui:Settings}} › {{ui:ModelCraft}} › 滚动设置：

| 手势 | 触控板（或自动判断） | 鼠标滚轮 |
|---|---|---|
| 双指滑动 | 环绕 | 朝指针方向缩放 |
| {{key:Shift}}+双指滑动 | 平移 | 缩放 |
| 捏合 | 朝指针方向缩放 | 朝指针方向缩放 |
| 双指按下并拖动（按住辅助点击） | 平移 | 平移 |

参见[环绕、平移和缩放](topic:orbit-pan-zoom#on-a-trackpad)以及[ModelCraft 设置](topic:settings#scrolling-mouse-wheel-or-trackpad)。

## 建模器式按键

当{{ui:Settings}} › {{ui:ModelCraft}} › 控制设为建模器式时：

| 按键 | 作用 |
|---|---|
| {{key:W}}或{{key:Space}} | {{ui:Select}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Line}} / {{ui:Rectangle}} / {{ui:Circle}} / {{ui:Polygon}} |
| {{key:E}} | {{ui:Push/pull}}（拉伸） |
| {{key:T}} | {{ui:Tape}}测量 |
| {{key:D}} | {{ui:Dimension}} |
| {{key:G}} | 立即从指针位置移动所选内容 |
| {{key:R}} | 绕所选内容的中心（蓝轴）旋转所选内容 |
| {{key:S}} | 绕所选内容的中心缩放 |
| {{key:X}} / {{key:Y}} / {{key:Z}}，在移动或旋转时 | 锁定红轴 / 绿轴 / 蓝轴（再次按下可解锁） |
| 单击或{{key:Enter}} | 放下 |
| {{key:Esc}}或右键单击 | 放回原处 |
| {{key:Shift+D}} | 创建副本并移动副本 |
| {{key:X}}或{{key:Delete}} | 删除所选内容 |
| {{key:A}} / {{key:Alt+A}} | 全选 / 取消选择 |
| {{key:Tab}} | 打开所选群组或组件；再次按下则关闭 |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | 创建群组 / 创建组件 |
| 小键盘{{key:1}} / {{key:3}} / {{key:7}} | 前 / 右 / 顶视图（{{key:Mod}}切换为后 / 左 / 底视图） |
| 小键盘{{key:5}} | 开启或关闭透视 |
| 小键盘{{key:.}} | 缩放到所选内容 |
| {{key:Home}}或{{key:Shift+C}} | 范围缩放 |
| {{key:Shift+Tab}} | 开启或关闭捕捉 |
| 按住中键拖动 / 加{{key:Shift}} / 加{{key:Mod}} | 环绕 / 平移 / 缩放 |
| {{key:Alt}}+拖动 / {{key:Alt+Shift}}+拖动 | 环绕 / 平移（无需中键） |

复制、粘贴、撤销、保存和打开仍使用上方列出的按键。输入的数值、数值框和{{ui:Push/pull}}在两种风格中的工作方式相同。

## 触摸屏

| 手势 | 作用 |
|---|---|
| 轻触 | 使用当前工具单击 |
| 双击轻触 | 双击 |
| 按下、拖动、抬起 | 与鼠标的按下、拖动、松开相同 |
| 双指捏合 | 缩放 |
| 双指同时移动 | 平移（在 设置 › ModelCraft › 触摸屏 中可改为环绕） |
| 三指同时移动 | 环绕（双指环绕时则为平移） |
| 单指保持不动 | 结束工具操作，相当于{{key:Enter}}；若无任何操作，则拖动即可环绕 |
| 单指操作时按下第二根手指 | 取消该操作 |
| {{ui:Orbit}}工具，然后单指拖动 | 环绕 |

在触摸屏上输入数值时，请轻触底部的数值框，输入内容，然后按键盘上的Enter（或“前往”）键。

## 移动的位置

移动位于{{ui:Move}}工具中，快捷键为{{key:M}}：选择要移动的对象，单击基点，然后单击第二个点或输入距离。参见[移动、复制和创建阵列](topic:move-copy)。
