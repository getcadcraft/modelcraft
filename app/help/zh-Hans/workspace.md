---
title: ModelCraft 界面
summary: 按屏幕上的名称介绍工具栏、两侧面板、3D视图和状态栏。
keywords: 界面, 屏幕, 布局, 工具栏, 面板, 大纲, 实体信息, 样式, 场景, 状态栏, 数值框, 单位, 导览
from: a4012c9c
---

自上而下依次为：应用栏、工具栏、三列（左侧面板、3D视图、右侧面板）以及状态栏。

## 应用栏

最顶部的细长栏属于每个CadCraft应用。其中包括应用名称和版本、{{ui:About ModelCraft}}、屏幕模式按钮，以及{{ui:Paper}} / {{ui:Model}}切换。

- {{ui:Paper}}为浅色主题，{{ui:Model}}为深色主题。3D视图的颜色会随之改变；模型本身不变。
- 屏幕模式按钮（初始显示为{{ui:Full screen}}）以及{{key:Ctrl+Shift+F}}可在三种模式之间切换：正常、全屏，以及隐藏栏的全屏。隐藏栏时，将指针移至屏幕顶部边缘（或轻触）即可将其调出。{{key:Esc}}可退出全屏。

:::note
{{key:Ctrl+Shift+F}}在每台电脑上都使用Control键，包括Mac。在iPhone上，由于浏览器不支持全屏，该按钮仅用于隐藏和显示栏。
:::

## 工具栏

工具栏分为若干带标签的组。将鼠标悬停在按钮上即可查看其名称和按键。

{{ui:File}}、{{ui:Edit}}和{{ui:Camera}}位于最前，其后为{{ui:Workspace}}列表，再后为当前工作空间的工具；下表为{{ui:Model}}的工具。在带有工具行、工具箱或工具集的布局中，{{ui:Workspace}}组会为每个工作空间提供一个按钮。{{ui:Workspace}}列表用于切换工具栏和右侧面板的用途：{{ui:Model}}（推拉建模，见下文的导览）、{{ui:Mesh}}（[编辑网格](topic:mesh-edit)）、{{ui:Curve}}（[曲线对象](topic:curves)）、{{ui:UV}}（[布置UV](topic:uv)）、{{ui:Sculpt}}（[雕刻](topic:sculpt)）、{{ui:Shading}}（[用节点制作的材质](topic:shading)）、{{ui:Animate}}（[动画](topic:animate)）以及{{ui:Render}}（[在视图中渲染](topic:render#render-in-the-view)）。

| 组 | 按钮 |
|---|---|
| 文件 | {{ui:New}}、{{ui:Open}}、{{ui:Save}}、{{ui:Import}}、{{ui:Export}}（格式菜单） |
| 绘制 | {{ui:Line}}（{{key:L}}）、{{ui:Rectangle}}（{{key:R}}）、{{ui:Circle}}（{{key:C}}）、{{ui:Polygon}}（{{key:N}}） |
| 修改 | {{ui:Select}}（{{key:Space}}）、{{ui:Push/pull}}（{{key:P}}）、{{ui:Move}}（{{key:M}}）、{{ui:Rotate}}（{{key:Q}}）、{{ui:Scale}}（{{key:S}}）、{{ui:Eraser}}（{{key:E}}）、{{ui:Tape}}（{{key:T}}） |
| 组织 | {{ui:Component}}（{{key:G}}）、{{ui:Group}}（{{key:Shift+G}}）、{{ui:Explode}} |
| 编辑 | {{ui:Undo}}（{{key:Mod+Z}}）、{{ui:Redo}}（{{key:Mod+Y}}）、{{ui:Copy}}（{{key:Mod+C}}）、{{ui:Paste}}（{{key:Mod+V}}）、{{ui:More}}（菜单：剪切、复制、粘贴、原位粘贴{{key:Mod+Shift+V}}、创建副本{{key:Mod+D}}、删除、全选、取消选择，以及按键风格） |
| 相机 | {{ui:Orbit}}（{{key:O}}）、{{ui:Pan}}（{{key:H}}）、{{ui:Zoom}}（{{key:Z}}）、{{ui:Extents}}（{{key:Shift+Z}}）、{{ui:Views}}（菜单） |

所显示的按键为推拉式按键；若在[ModelCraft 设置](topic:settings)中选择了建模器式风格，工具提示则会显示对应的按键。正在使用的工具会显示为按下状态。在窄屏上，工具栏可横向滚动。

{{ui:Views}}菜单包含{{ui:Iso}}、{{ui:Top}}、{{ui:Front}}、{{ui:Right}}、{{ui:Back}}、{{ui:Left}}和{{ui:Bottom}}（均适合模型），以及{{ui:Perspective}}，用于在透视投影与平行投影之间切换。

## 3D视图

位于屏幕中部。红、绿、蓝线为坐标轴：红色和绿色位于地面上，蓝色朝上，且**北方为绿轴**。它们的交点即为原点。

- 开始时，会出现一张标题为“开始建模”的卡片，列出最常用的几个按键。选择绘图工具或在视图中单击后，卡片会消失。
- 工具工作时，视图会显示**推断标记**：指针捕捉处的小型彩色图形（端点处为绿色圆形，中点处为青色圆形，边上为红色方形，面上为蓝色菱形）。参见[推断与捕捉](topic:inference)。
- 被选中的物体会变为蓝色。从背面看到的面为蓝灰色。
- 打开群组进行编辑时，群组外的所有内容会淡化，坐标轴会移至群组自身的坐标轴。
- 当模型包含场景时，视图顶部会出现一排场景标签页。
- 将文件拖放到视图的任意位置即可打开或导入。

## 左侧面板

**{{ui:Outliner}}**列出模型中的群组和组件，其嵌套关系与模型中一致。被多次使用的组件会显示次数，例如“Window (4)”。

- 单击名称即可选中。双击可打开以进行编辑。
- **按名称查找**（在存在两个或更多群组时显示）仅保留名称匹配的行，以及它们所在的群组。按{{key:Esc}}可清除。
- 行末的**眼睛**图标可隐藏或显示该群组或组件（与{{ui:Edit}} › {{ui:More}} › {{ui:Hide}}的效果相同）。标记图标表示其因所属的[标记](topic:tags)而被隐藏。
- **就地重命名：**单击某行，然后按{{key:F2}}，输入名称，再按{{key:Enter}}（按{{key:Esc}}保留原名称）。
- **拖动某行**到另一群组行的中部，即可将其移入该群组；拖到某行的顶部或底部边缘，则会将其放在该行之前或之后；拖到{{ui:Outliner}}标题上，则会将其移至顶层。它在模型中的位置保持不变，并保留其颜色、标记和名称。群组不能放入自身之中。每次移动计为一个撤销步骤。参见[在大纲中重新排列](topic:groups-components#rearrange-in-the-outliner)。
- 在群组内部编辑时，会显示一行“正在编辑：模型 › …”，并出现{{ui:Close group}}按钮。它会一次性关闭所有已打开的层级。

**{{ui:Components}}**列出每个组件定义，以及已放置的副本数量（“3×”），并有一个{{ui:Place}}按钮，可在单击处添加另一个副本。

## 右侧面板

**{{ui:Entity info}}**描述所选内容。其标题会随所选内容而变化：

| 标题 | 显示内容 | 按钮 |
|---|---|---|
| 模型（未选择任何内容） | 面、边、群组、组件及其放置数量、辅助线、整体尺寸 | {{ui:Delete all guides}}（存在辅助线时） |
| 面 | 面积、孔洞数量 | {{ui:Reverse face}} |
| 边 | 长度 | 无 |
| 群组或组件 | 名称（输入即可重命名）、放置次数、是否为闭合实体、其体积、其尺寸 | {{ui:Edit}}、{{ui:Explode}}、{{ui:Make unique}}（放置多次的组件）、{{ui:Make component}}（群组） |
| 辅助点或辅助线 | 无 | {{ui:Delete}} |
| 多个对象 | 面、边、群组和辅助线的数量，以及面的总面积 | {{ui:Make component (G)}}、{{ui:Make group (Shift+G)}} |

**{{ui:Style}}**设置模型的绘制方式：{{ui:Faces}}（{{ui:Shaded}}、{{ui:Hidden line}}、{{ui:Wireframe}}、{{ui:X-ray}}）、{{ui:Show edges}}，以及带有日期、时间和太阳位置的{{ui:Sun shadows}}。参见[样式与日照阴影](topic:styles-shadows)。

**{{ui:Scenes}}**用于保存视图：{{ui:Add scene}}、场景列表，以及{{ui:Previous}}、{{ui:Play}}和{{ui:Next}}。参见[将视图保存为场景](topic:scenes)。

## 状态栏

沿底部从左到右依次为：

1. **提示**：工具接下来需要什么，或指针正捕捉到什么（“端点”、“位于红轴上”）。
2. **消息**：刚刚发生的事情（“已撤销推/拉。”、“已导入site.dxf：地面上有1697条边，位于一个群组中。”），或某项操作未能成功的原因。
3. **数值框**：其标签随工具而变化（{{ui:Length}}、{{ui:Dimensions}}、{{ui:Radius}}、{{ui:Sides}}、{{ui:Distance}}、{{ui:Angle}}、{{ui:Scale}}、{{ui:Offset}}）。工作时显示实时尺寸，并接受输入的内容。参见[在数值框中输入精确尺寸](topic:value-box)。
4. **按键风格**：{{ui:Keys: Push-pull}}或{{ui:Keys: Modeler}}可同时切换键盘快捷键和鼠标按钮（与[ModelCraft 设置](topic:settings)中相同）。
5. **{{ui:Snap}}和{{ui:Collide}}**：捕捉到点、边和轴，以及实体在接触处停止。划线表示关闭。点击即可切换。参见[ModelCraft 设置](topic:settings)。
6. **单位选择器**：用于显示长度的单位。参见[开始使用](topic:getting-started#check-the-units-first)。

## 在窄屏上

宽度小于约760像素（手机或窄窗口）时，3D视图独占屏幕。工具栏为一行可横向滚动的工具条，面板则从屏幕底部的栏中以浮层形式打开。
