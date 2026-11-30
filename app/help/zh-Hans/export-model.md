---
title: 将模型导出到其他程序
summary: 为渲染、网页、3D打印、BIM和BimCraft选择合适的导出格式，并查看每种格式保留了哪些内容。
keywords: 打印, 3MF, PDF, 纸张, 图像, PNG, 图片, 截图, 渲染, 保存视图, 导出, 分享, 渲染图, glTF, GLB, Collada, DAE, OBJ, STL, 3D打印, IFC, BIM, BimCraft, 发送, 其他软件
from: 10c39b46
---

导出会生成模型在另一种格式下的副本。请保留`.modelcraft`文件：它是唯一保存全部内容的文件，也是ModelCraft可直接打开的唯一文件。

## 导出

1. 先保存（{{key:Mod+S}}），以确保工作文件安全。
2. 点击{{ui:File}}组中的{{ui:Export}}。
3. 选择格式。浏览器会下载该文件，文件名与模型名称相同。

导出的是整个模型。若要只导出一部分，请先保存，删除其余部分，再导出，然后撤销或重新打开文件。

## 选择格式

| 需要 | 选择 | 说明 |
|---|---|---|
| 在另一款三维建模软件中打开 | {{ui:Collada (.dae)}} | 保留群组、嵌套群组、组件（共享而非复制）、名称和颜色。Z轴向上，单位为米。 |
| 渲染，或在可视化程序中使用 | {{ui:OBJ (.obj)}}或{{ui:glTF binary (.glb)}} | OBJ 的兼容性最广；它会将每个群组的放置位置写为单独的对象，但不保存颜色，也不保存共享组件。glTF 会保留组件和颜色。 |
| 发布到网页、游戏引擎或AR中 | {{ui:glTF binary (.glb)}} | 单个文件，包含全部内容。 |
| 进行3D打印 | {{ui:Check for 3D printing (STL or 3MF)…}} | 检查模型是否闭合、面的朝向是否正确，然后以毫米为单位写出STL或3MF。参见[为3D打印准备模型](topic:print-3d)。{{ui:STL for printing (.stl, millimeters)}}会在不做检查的情况下导出整个模型。 |
| 在BimCraft或其他BIM程序中打开 | {{ui:IFC for BimCraft (.ifc)}}或{{ui:IFC 4.3 for BimCraft (.ifc)}} | 每个顶层群组或组件都会成为一个构件。第一个选项写出 IFC4；第二个选项写出同一文件的 IFC 4.3 版本：先写为 IFC4，再转换为 4.3，并根据 4.3 架构检查每个值；状态栏会显示转换产生了多少条注释。 |

状态栏会确认每次导出，例如“已导出House.stl（毫米）。”或“已导出House.dae（Collada 1.4.1，Z轴向上，单位为米；组件保持共享）。”

## 导出前

- **将对象编组。** Collada、glTF 和 IFC 会将群组和组件保留为独立对象。散落的几何体会作为一整块导出；在 IFC 中，它会成为一个名为“Loose geometry”的构件。
- **为它们命名。** 群组和组件的名称会写入 Collada 和 IFC，因此名为“North wall”的墙导出后仍为“North wall”。
- **检查面的朝向。** 外侧显示为蓝灰色的面，在导出时会朝向内侧。请使用{{ui:Reverse face}}修正（参见[删除与清理](topic:erase#a-face-facing-the-wrong-way)）。
- **用于打印时，** 请将各部件制成闭合实体：选择每个群组，并检查{{ui:Entity info}}中是否显示“Solid: Yes”。然后将模型缩放到打印尺寸，或在打印机软件中缩放。

## 将模型发送到BimCraft

1. 将每个建筑部件制作为群组或组件，并为其命名。
2. 选择{{ui:Export}}，然后选择{{ui:IFC for BimCraft (.ifc)}}（IFC4）或{{ui:IFC 4.3 for BimCraft (.ifc)}}。
3. 在BimCraft中打开下载的`.ifc`文件。

若用于概念体量，请改用{{ui:Export}} › {{ui:Massing to BimCraft…}}：每个群组都会作为一个体量方案发送，包含楼层、楼层面积和体积。参见[将体量发送到BimCraft](topic:massing-to-bimcraft)。

普通的 IFC 导出与这两个应用之间没有直接关联。该 IFC 只有一个楼层，每个构件都是没有类型和属性的通用建筑构件代理：只包含形状和名称。闭合的群组会成为实体形状；未闭合的群组则会成为曲面。

## 不属于任何面的线

不属于任何面的边（类似辅助线的线条、导入的场地平面图）会以线条形式写入 OBJ 和 Collada。glTF 和 STL 没有存放这些线条的位置，因此会将其省略。辅助线和场景不会导出为任何格式。

## 将视图保存为图像

{{ui:Export}} › {{ui:Image of the view (.png)}}会按屏幕上的大小，原样保存3D视图所显示的内容。{{ui:Image at twice the size (.png)}}会将其保存为宽和高各两倍的图像（用于打印或清晰的幻灯片），其中的标注和标记会按该尺寸重新绘制，而不是拉伸。

若要得到接近日光效果的图片（天空、太阳、柔和阴影、玻璃），请改用{{ui:Export}} › {{ui:Render a picture…}}：参见[渲染图片](topic:render)。

若要得到干净的图片，请先开启[展示视图](topic:styles-shadows#presentation-view)（{{key:Shift+P}}）：坐标轴、辅助线、剖面轮廓和当前选择都不会显示。设置好相机、样式和阴影，或转到[场景](topic:scenes)；若要将场景保存为动态影片，请在{{ui:Scenes}}面板中使用{{ui:Export animation}}。

## 打印视图，或将其保存为PDF

- {{ui:Export}} › {{ui:PDF of the view (.pdf)}}会保存为单页PDF：视图按屏幕尺寸的两倍显示，并带有标注，位于A4纸张上（当模型以英尺和英寸为单位时使用Letter纸张），横向排版，底部有一行文字，给出文件名、日期和单位。
- {{ui:Export}} › {{ui:Print the view…}}会将同样的页面放入浏览器的打印对话框中。选择打印机，或选择“另存为PDF”。

页面按视图原样显示：透视视图没有比例。若要得到按比例的图纸，请关闭{{ui:Perspective}}，从{{ui:Top}}或{{ui:Front}}视图观察，并为关键尺寸添加[标注](topic:dimensions)。[展示视图](topic:styles-shadows#presentation-view)会省略坐标轴、辅助线和当前选择；标注会保留。
