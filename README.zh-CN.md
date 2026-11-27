<p align="center"><sub>摄影 &nbsp; / &nbsp; 个人档案 &nbsp; / &nbsp; 上海</sub></p>

<h1 align="center">Jiaqi LI<br><sub>PHOTO JOURNAL</sub></h1>

<p align="center">一本关于照片、地点与片刻的安静影像日记。</p>

<p align="center">
  <a href="https://lijiaqi.art/">访问影像日记 ↗</a>
  &nbsp;&nbsp; · &nbsp;&nbsp;
  <a href="docs/PROJECT-GUIDE.md">项目指南（英文）</a>
  &nbsp;&nbsp; · &nbsp;&nbsp;
  <a href="README.md">English</a> &nbsp; / &nbsp; <strong>简体中文</strong>
</p>

<p align="center">
  <img src="Leica_Photo/optimized/L1000209.jpg-display.jpg" alt="一只鸟停在电线上，背景是云层密布的天空，黑白摄影" width="100%">
  <br><sub>保持好奇，继续漫游。</sub>
</p>

---

## 关于这本影像日记

这是 Jiaqi LI 的独立摄影作品集与视觉日记。项目以黑白街头摄影、城市生活
和光影之间的关系为线索，将作品展示与维护这些作品的工具放在一起。

**[浏览摄影作品](https://lijiaqi.art/#/works)** &nbsp; / &nbsp;
**[探索影像地图](https://lijiaqi.art/#/map)** &nbsp; / &nbsp;
**[关于与联系](https://lijiaqi.art/#/about)**

## 项目功能

| | |
| :--- | :--- |
| **01 / 摄影作品** | 自适应画廊、搜索与标签、不裁切的轮播和大图查看器。 |
| **02 / 地点** | 在世界地图上浏览已确认位置的照片；3D 不可用时自动使用平面地图。 |
| **03 / 你的留言** | 留言经审核后公开，支持时间、分页和独立留言备份。 |
| **04 / 幕后工作台** | 管理员可以管理草稿与发布状态、调整照片、查看匿名网站浏览量并备份作品。 |

网站支持英文、中文和法文、明暗主题，以及基于 Netlify Edge Function 的
可选环境天气动效；也可以作为**在线优先**的 PWA 安装，但它不是离线照片库。

## 技术背景

| 技术 | 用途 |
| :--- | :--- |
| **HTML、CSS 与 JavaScript** | 静态前端，无需构建步骤；图标使用精简内联子集，非首屏依赖按需加载。 |
| **Netlify** | 提供网站托管、安全与缓存响应头，以及 `/api/weather` 边缘函数。 |
| **Supabase** | 提供 PostgreSQL、身份验证和私有图片存储，通过数据库策略控制访问。 |
| **Three.js、D3 与 TopoJSON** | 构建交互式地球和地图；依赖已保存在仓库中。 |
| **浏览器测试与 PGlite** | 使用隔离的界面数据和内存数据库检查真实迁移脚本。 |

## 本地运行

在仓库根目录启动静态服务器。例如，在 Windows 上运行：

```powershell
py -m http.server 8765 --bind 127.0.0.1
```

然后打开 [localhost:8765](http://127.0.0.1:8765/)。无需安装 Node.js 或
执行构建；云端数据和部分服务仍需要网络连接。

> **当前前端连接的是站长现有的 Supabase 项目。** 在本地提交留言或执行
> 管理员操作，也可能修改线上数据。实验前请先检查配置；独立开发应使用
> 隔离的项目。

## 部署与文档

部署仓库根目录，并包含 `assets`、`Leica_Photo` 和 `vendor`。数据库迁移
需要按顺序**手动执行**；部署前端不会自动运行 SQL。现有配置和管理员
策略针对当前项目，使用其他 Supabase 项目前应先检查并调整。

- [项目指南（英文）](docs/PROJECT-GUIDE.md) — 配置、部署、验证、留言板与备份。
- [数据库脚本说明（英文）](database/README.md) — 迁移顺序和数据修正。
- [第三方依赖说明（英文）](vendor/README.md) — 本地依赖及其许可证。

仓库包含摄影作品和第三方资源；重新使用前请核对各自的权利及许可证。

---

<p align="center"><sub>JIAQI LI &nbsp; · &nbsp; PHOTO JOURNAL</sub></p>
