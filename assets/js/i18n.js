// Author: Jiaqi LI
(() => {
  const storageKey = 'jiaqi-photo-language';
  const translations = {
    'A NOTE FROM YOU': {zh:'来自你的留言',fr:'UN MOT DE VOUS'},
    'Guestbook': {zh:'留言板',fr:'Livre d’or'},
    'Guestbook is unavailable. Please reload.': {zh:'留言板暂不可用，请重新加载页面。',fr:'Le livre d’or est indisponible. Rechargez la page.'},
    'A quiet space to share a thought, a memory, or simply say hello.': {zh:'留下一点想法、一段回忆，或简单地说声你好。',fr:'Un espace tranquille pour partager une pensée, un souvenir ou simplement dire bonjour.'},
    'Name': {zh:'昵称',fr:'Nom'},
    'Message': {zh:'留言内容',fr:'Message'},
    'MESSAGES': {zh:'留言',fr:'MESSAGES'},
    'Messages are public after review. A salted network-address hash is used for spam limits.': {zh:'留言经审核后公开。为限制垃圾留言，系统会使用加盐后的网络地址摘要。',fr:'Les messages sont publics après vérification. Une empreinte salée de l’adresse réseau limite les envois indésirables.'},
    'Send message': {zh:'提交留言',fr:'Envoyer le message'},
    'Load more messages': {zh:'查看更多留言',fr:'Afficher plus de messages'},
    'Loading messages…': {zh:'正在加载留言……',fr:'Chargement des messages…'},
    'No messages yet.': {zh:'暂时还没有留言。',fr:'Aucun message pour le moment.'},
    'Guestbook messages could not load. Please retry.': {zh:'留言加载失败，请重试。',fr:'Impossible de charger les messages. Réessayez.'},
    'Enter a name and a message.': {zh:'请输入昵称和留言内容。',fr:'Saisissez un nom et un message.'},
    'Sending message…': {zh:'正在提交留言……',fr:'Envoi du message…'},
    'Thank you. Your message was received and is awaiting review.': {zh:'谢谢你的留言！已收到，审核通过后会公开。',fr:'Merci ! Votre message a été reçu et sera publié après vérification.'},
    'Could not confirm your submission. It may have been received; please wait before retrying.': {zh:'无法确认留言是否提交成功；可能已经收到，请稍后再试。',fr:'Impossible de confirmer l’envoi. Le message a peut-être été reçu ; attendez avant de réessayer.'},
    'Name must contain 1 to 40 characters and no control characters.': {zh:'昵称需为 1 至 40 个字符，且不能包含控制字符。',fr:'Le nom doit contenir 1 à 40 caractères, sans caractères de contrôle.'},
    'Message must contain 1 to 500 characters.': {zh:'留言内容需为 1 至 500 个字符。',fr:'Le message doit contenir 1 à 500 caractères.'},
    'Guestbook submission is unavailable. Please try again later.': {zh:'暂时无法提交留言，请稍后重试。',fr:'L’envoi est momentanément indisponible. Réessayez plus tard.'},
    'Too many guestbook submissions. Please try again in 10 minutes.': {zh:'留言提交过于频繁，请 10 分钟后再试。',fr:'Trop de messages envoyés. Réessayez dans 10 minutes.'},
    'The guestbook review queue is full. Please try again later.': {zh:'待审核留言已满，请稍后再试。',fr:'La file de vérification est pleine. Réessayez plus tard.'},
    'Review messages before publication. Guestbook backups are separate from photo backups and include private pending messages.': {zh:'留言须审核后才会公开。留言备份独立于照片备份，包含未公开的待审核留言。',fr:'Vérifiez les messages avant publication. Les sauvegardes du livre d’or sont séparées des photos et contiennent les messages en attente.'},
    'Pending': {zh:'待审核',fr:'En attente'},
    'Refresh messages': {zh:'刷新留言',fr:'Actualiser les messages'},
    'No messages in this list.': {zh:'此列表暂无留言。',fr:'Aucun message dans cette liste.'},
    'Approve': {zh:'通过审核',fr:'Approuver'},
    'Delete message': {zh:'删除留言',fr:'Supprimer le message'},
    'Permanently delete this guestbook message?': {zh:'确定永久删除这条留言吗？',fr:'Supprimer définitivement ce message ?'},
    'Working…': {zh:'正在处理……',fr:'Traitement…'},
    'Message approved.': {zh:'留言已通过审核并公开。',fr:'Le message est approuvé et publié.'},
    'Message deleted.': {zh:'留言已删除。',fr:'Le message a été supprimé.'},
    'Could not confirm the action. Refresh the guestbook before retrying.': {zh:'无法确认操作结果，请先刷新留言列表再重试。',fr:'Impossible de confirmer l’action. Actualisez les messages avant de réessayer.'},
    'Database update required: run the guestbook migration before using this feature.': {zh:'需要先运行留言板数据库迁移，才能使用此功能。',fr:'Exécutez la migration du livre d’or avant d’utiliser cette fonction.'},
    'Guestbook backup': {zh:'留言备份',fr:'Sauvegarde du livre d’or'},
    'Download guestbook backup': {zh:'下载留言备份',fr:'Télécharger la sauvegarde du livre d’or'},
    'Guestbook backup file': {zh:'留言备份文件',fr:'Fichier de sauvegarde du livre d’or'},
    'Restore missing messages': {zh:'恢复缺失留言',fr:'Restaurer les messages manquants'},
    'Backup ready: {count} messages. Existing messages stay unchanged; restored messages await review.': {zh:'备份已检查：{count} 条留言。现有留言不变，恢复的留言需重新审核。',fr:'Sauvegarde vérifiée : {count} messages. Les messages existants restent inchangés ; les messages restaurés attendent vérification.'},
    'Preparing guestbook backup…': {zh:'正在准备留言备份……',fr:'Préparation de la sauvegarde…'},
    'Guestbook changed during backup. Please retry.': {zh:'备份过程中留言发生变化，请重试。',fr:'Les messages ont changé pendant la sauvegarde. Réessayez.'},
    'Guestbook backup exceeds the 32 MiB browser limit.': {zh:'留言备份超过浏览器 32 MiB 限制，请使用数据库导出。',fr:'La sauvegarde dépasse la limite de 32 MiB du navigateur. Utilisez un export de base de données.'},
    'Guestbook backup download requested. Check your downloads and keep it private.': {zh:'已请求下载留言备份。请检查下载文件并妥善保密。',fr:'Le téléchargement a été demandé. Vérifiez le fichier et gardez-le privé.'},
    'Guestbook backup failed. No backup was downloaded.': {zh:'留言备份失败，未下载任何备份。',fr:'Échec de la sauvegarde. Aucun fichier n’a été téléchargé.'},
    'Checking guestbook backup…': {zh:'正在检查留言备份……',fr:'Vérification de la sauvegarde…'},
    'Guestbook backup checked. No messages have been changed.': {zh:'留言备份已检查，尚未修改任何留言。',fr:'Sauvegarde vérifiée. Aucun message n’a été modifié.'},
    'This is not a guestbook backup from this project.': {zh:'这不是来自当前项目的留言备份。',fr:'Ce fichier n’est pas une sauvegarde du livre d’or de ce projet.'},
    'The guestbook backup contains an invalid or duplicate message.': {zh:'留言备份包含无效或重复的留言。',fr:'La sauvegarde contient un message invalide ou en double.'},
    'Guestbook backup could not be read. No messages have been changed.': {zh:'无法读取留言备份，尚未修改任何留言。',fr:'Impossible de lire la sauvegarde. Aucun message n’a été modifié.'},
    'Restore missing guestbook messages as pending? Existing messages will not be changed.': {zh:'将缺失的留言恢复为待审核状态？现有留言不会改变。',fr:'Restaurer les messages manquants en attente de vérification ? Les messages existants resteront inchangés.'},
    'Restoring guestbook messages…': {zh:'正在恢复留言……',fr:'Restauration des messages…'},
    'Restored {restored} messages; skipped {skipped} existing messages. Restored messages await review.': {zh:'已恢复 {restored} 条，跳过 {skipped} 条现有留言。恢复的留言需重新审核。',fr:'{restored} messages restaurés ; {skipped} messages existants ignorés. Les messages restaurés attendent vérification.'},
    'Restore stopped after {restored} confirmed messages. Some changes may have succeeded; retry the same backup to skip existing messages.': {zh:'恢复中止，已确认恢复 {restored} 条。其他操作可能已成功；可重试同一备份，现有留言会被跳过。',fr:'Restauration interrompue après {restored} messages confirmés. Certaines opérations ont pu réussir ; réessayez la même sauvegarde pour ignorer les messages existants.'},
    'Administration': {zh:'照片管理',fr:'Administration'},
    'You are offline. Reconnect before saving changes.': {zh:'当前离线，请恢复网络后再保存修改。',fr:'Vous êtes hors ligne. Reconnectez-vous avant d’enregistrer les modifications.'},
    'Copy WeChat ID': {zh:'复制微信号',fr:'Copier l’identifiant WeChat'},
    'Copy Rednote ID': {zh:'复制小红书号',fr:'Copier l’identifiant Rednote'},
    'Account copied': {zh:'账号已复制',fr:'Identifiant copié'},
    'Copy unavailable. Please copy the account manually.': {zh:'无法自动复制，请手动复制账号。',fr:'Copie indisponible. Copiez l’identifiant manuellement.'},
    'View photograph': {zh:'查看照片',fr:'Voir la photographie'},
    'Country not specified': {zh:'未注明国家',fr:'Pays non renseigné'},
    'Collection view': {zh:'作品展示方式',fr:'Affichage de la collection'},
    'Default order': {zh:'默认顺序',fr:'Ordre par défaut'},
    'By month': {zh:'按拍摄月份',fr:'Par mois'},
    'By location': {zh:'按拍摄地点',fr:'Par lieu'},
    'Date order': {zh:'时间顺序',fr:'Ordre des dates'},
    'Newest first': {zh:'最新在前',fr:'Plus récentes'},
    'Oldest first': {zh:'最早在前',fr:'Plus anciennes'},
    'Date not specified': {zh:'未注明日期',fr:'Date non renseignée'},
    'Image unavailable': {zh:'图片暂不可用',fr:'Image indisponible'},
    'Adjust photograph': {zh:'调整照片',fr:'Retoucher la photographie'},
    'Adjustments always start from the preserved original. Save publishes the new image immediately when this photograph is published.': {zh:'每次调整都从保留的原图开始。如果照片已发布，保存后新版本会立即显示。',fr:'Les réglages repartent toujours de l’original préservé. Pour une photographie publiée, l’enregistrement affiche immédiatement la nouvelle version.'},
    'Photograph adjustment preview': {zh:'照片调整预览',fr:'Aperçu des réglages photographiques'},
    'Loading original photograph…': {zh:'正在加载原图……',fr:'Chargement de l’original…'},
    'Preview ready. Changes are not saved until you choose Save image adjustment.': {zh:'预览已就绪。点击“保存图片调整”后才会保存更改。',fr:'Aperçu prêt. Les modifications ne sont enregistrées qu’après avoir choisi « Enregistrer les réglages ».'},
    'Brightness': {zh:'亮度',fr:'Luminosité'},
    'Contrast': {zh:'对比度',fr:'Contraste'},
    'Highlights': {zh:'高光',fr:'Hautes lumières'},
    'Shadows': {zh:'阴影',fr:'Ombres'},
    'Black and white': {zh:'黑白强度',fr:'Intensité du noir et blanc'},
    'Crop left': {zh:'裁剪左侧',fr:'Recadrer à gauche'},
    'Crop top': {zh:'裁剪顶部',fr:'Recadrer en haut'},
    'Crop right': {zh:'裁剪右侧',fr:'Recadrer à droite'},
    'Crop bottom': {zh:'裁剪底部',fr:'Recadrer en bas'},
    'Rotation': {zh:'旋转',fr:'Rotation'},
    'Flip horizontally': {zh:'水平翻转',fr:'Retourner horizontalement'},
    'Flip vertically': {zh:'垂直翻转',fr:'Retourner verticalement'},
    'Save image adjustment': {zh:'保存图片调整',fr:'Enregistrer les réglages'},
    'Saving image adjustment…': {zh:'正在保存图片调整……',fr:'Enregistrement des réglages…'},
    'Apply last saved adjustment': {zh:'套用上次保存的调整',fr:'Appliquer les derniers réglages enregistrés'},
    'Last adjustment applied to the preview. Save to keep these changes.': {zh:'已将上次调整应用到预览，保存后才会生效。',fr:'Les derniers réglages sont appliqués à l’aperçu. Enregistrez pour conserver ces modifications.'},
    'No last saved adjustment is available.': {zh:'没有可套用的已保存调整。',fr:'Aucun réglage enregistré n’est disponible.'},
    'Restore original': {zh:'恢复原图',fr:'Restaurer l’original'},
    'Cloud original is preserved. The existing upload may already be smaller than your camera original.': {zh:'云端原图会保留；现有上传文件可能已经小于相机原始文件。',fr:'L’original dans le cloud est conservé. Le fichier envoyé peut déjà être plus petit que l’original de l’appareil.'},
    'The original bundled file remains unchanged in the website deployment.': {zh:'网站部署中的原始照片文件不会被修改。',fr:'Le fichier original fourni avec le site reste inchangé.'},
    'The original image could not be loaded. Refresh and retry before saving.': {zh:'无法加载原图。请刷新后重试，再保存调整。',fr:'Impossible de charger l’original. Actualisez et réessayez avant d’enregistrer.'},
    'This browser does not support image editing.': {zh:'此浏览器不支持图片编辑。',fr:'Ce navigateur ne prend pas en charge la retouche d’image.'},
    'Original photograph restored. Adjustments are reset.': {zh:'已恢复原图，并重置所有调整。',fr:'L’original est restauré et les réglages sont réinitialisés.'},
    'Image adjustment saved. The original is preserved.': {zh:'图片调整已保存，原图仍保留。',fr:'Les réglages sont enregistrés. L’original est conservé.'},
    'Original photograph restored. The bundled or uploaded original was not changed.': {zh:'已恢复原图；项目内或上传的原始文件均未被修改。',fr:'L’original est restauré. Le fichier fourni ou envoyé n’a pas été modifié.'},
    'Restore the original photograph? The saved edited copy will be removed.': {zh:'要恢复原图吗？已保存的编辑副本将被删除。',fr:'Restaurer la photographie originale ? La copie retouchée sera supprimée.'},
    'Discard unsaved image adjustments? Save them separately first.': {zh:'要放弃尚未保存的图片调整吗？如需保留，请先单独保存图片调整。',fr:'Abandonner les réglages non enregistrés ? Enregistrez-les séparément pour les conserver.'},
    'The original image is not ready. Wait for the preview and retry.': {zh:'原图尚未就绪。请等待预览加载后重试。',fr:'L’original n’est pas prêt. Attendez l’aperçu, puis réessayez.'},
    'Some images are unavailable. Other photographs are still accessible.': {zh:'部分图片暂不可用，其余作品仍可浏览。',fr:'Certaines images sont indisponibles. Les autres photographies restent accessibles.'},
    'This photograph changed in another session. Refresh the list before saving.': {zh:'这张照片已在其他窗口中修改。请先复制保留当前输入，再刷新列表后重新编辑。',fr:'Cette photographie a été modifiée dans une autre session. Conservez votre saisie, puis actualisez la liste avant de modifier à nouveau.'},
    'Reload the website before saving. This editor is out of date.': {zh:'当前编辑器版本已过期。请先保留输入内容，再重新加载网站后编辑。',fr:'Cet éditeur est obsolète. Conservez votre saisie, puis rechargez le site avant de modifier à nouveau.'},
    'Database update required: run database/migrations/supabase-edit-conflicts.sql in the Supabase SQL Editor, then refresh the list. Nothing has been saved.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-edit-conflicts.sql，然后刷新列表。本次未保存任何修改。',fr:'Mise à jour requise : exécutez database/migrations/supabase-edit-conflicts.sql dans Supabase SQL Editor, puis actualisez la liste. Aucune modification enregistrée.'},
    'Retry': {zh:'重试',fr:'Réessayer'},
    'Processing photograph...': {zh:'正在处理照片……',fr:'Traitement de la photographie…'},
    'Uploading photograph...': {zh:'正在上传照片……',fr:'Envoi de la photographie…'},
    'Saving private draft...': {zh:'正在保存私有草稿……',fr:'Enregistrement du brouillon privé…'},
    'Generating previews...': {zh:'正在生成预览图……',fr:'Création des aperçus…'},
    'Loading published photographs...': {zh:'正在加载已发布照片……',fr:'Chargement des photographies publiées…'},
    'Cloud photographs could not refresh. Please retry.': {zh:'照片刷新失败，请重试。',fr:'Impossible d’actualiser les photographies. Veuillez réessayer.'},
    'Change language': {zh:'切换语言',fr:'Changer de langue'},
    'Main navigation': {zh:'主导航',fr:'Navigation principale'},
    'Home': {zh:'首页',fr:'Accueil'},
    'Works': {zh:'作品',fr:'Galerie'},
    'About': {zh:'关于',fr:'À propos'},
    'Map': {zh:'地图',fr:'Carte'},
    'Map · Jiaqi LI': {zh:'地图 · Jiaqi LI',fr:'Carte · Jiaqi LI'},
    'Map.': {zh:'地图。',fr:'Carte.'},
    'Switch to light theme': {zh:'切换到浅色主题',fr:'Passer au thème clair'},
    'Switch to dark theme': {zh:'切换到深色主题',fr:'Passer au thème sombre'},
    'Dark theme': {zh:'深色主题',fr:'Thème sombre'},
    'Weather effect': {zh:'天气效果',fr:'Effet météo'},
    'Hide weather effect': {zh:'关闭天气效果',fr:'Masquer l’effet météo'},
    'Show weather effect': {zh:'开启天气效果',fr:'Afficher l’effet météo'},
    'Site views': {zh:'网站浏览量',fr:'Visites du site'},
    'Total views': {zh:'总浏览量',fr:'Total'},
    'Last 30 days': {zh:'近 30 天',fr:'30 derniers jours'},
    'Last 7 days': {zh:'近 7 天',fr:'7 derniers jours'},
    'Last 24 hours': {zh:'近 24 小时',fr:'24 dernières heures'},
    'Counting since': {zh:'统计起始于',fr:'Comptage depuis le'},
    'Counts begin after the analytics SQL migration is installed.': {zh:'在 Supabase 执行统计 SQL 迁移后开始累计。',fr:'Le comptage commence après l’exécution de la migration SQL.'},
    'Admin sessions are excluded.': {zh:'管理员访问不计入统计。',fr:'Les sessions administrateur sont exclues.'},
    'Run database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable view counts.': {zh:'请在 Supabase SQL Editor 中运行 database/migrations/supabase-analytics.sql 以启用浏览量统计。',fr:'Exécutez database/migrations/supabase-analytics.sql dans Supabase SQL Editor pour activer les statistiques.'},
    'Run the updated database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable the views chart.': {zh:'请在 Supabase SQL Editor 中重新运行更新后的 database/migrations/supabase-analytics.sql 以启用趋势折线图。',fr:'Exécutez la version mise à jour de database/migrations/supabase-analytics.sql dans Supabase SQL Editor pour activer le graphique.'},
    'Could not load site views.': {zh:'暂时无法加载网站浏览量。',fr:'Impossible de charger les visites du site.'},
    'Could not load chart data.': {zh:'暂时无法加载趋势图数据。',fr:'Impossible de charger les données du graphique.'},
    'Chart granularity': {zh:'统计维度',fr:'Granularité du graphique'},
    'Views trend': {zh:'访问趋势',fr:'Tendance des visites'},
    'Hour': {zh:'小时',fr:'Heure'},
    'Day': {zh:'日',fr:'Jour'},
    'Month': {zh:'月',fr:'Mois'},
    'Year': {zh:'年',fr:'Année'},
    'Period total': {zh:'区间合计',fr:'Total de la période'},
    'Peak': {zh:'峰值',fr:'Pic'},
    'views': {zh:'次访问',fr:'visites'},
    'Sent': {zh:'已发送',fr:'Envoyé'},
    'Please fill out this field.': {zh:'请填写此字段。',fr:'Veuillez remplir ce champ.'},
    'Refresh': {zh:'刷新',fr:'Actualiser'},
    'Loading...': {zh:'加载中...',fr:'Chargement...'},
    'About Jiaqi LI': {zh:'关于 Jiaqi LI',fr:'À propos de Jiaqi LI'},
    'Home · Photo Journal': {zh:'首页 · 摄影日记',fr:'Accueil · Journal photo'},
    'Jiaqi LI · Photo Journal': {zh:'Jiaqi LI · 摄影日记',fr:'Jiaqi LI · Journal photo'},
    'Works · Jiaqi LI': {zh:'作品 · Jiaqi LI',fr:'Galerie · Jiaqi LI'},
    'About · Jiaqi LI': {zh:'关于 · Jiaqi LI',fr:'À propos · Jiaqi LI'},
    'Manage photographs · Jiaqi LI': {zh:'管理照片 · Jiaqi LI',fr:'Gérer les photos · Jiaqi LI'},
    'PRIVATE WORKSPACE': {zh:'私人管理空间',fr:'ESPACE PRIVÉ'},
    'Manage photographs': {zh:'管理照片',fr:'Gérer les photos'},
    'Administrator sign in': {zh:'管理员登录',fr:'Connexion administrateur'},
    'Sign in': {zh:'登录',fr:'Se connecter'},
    'Sign out': {zh:'退出登录',fr:'Se déconnecter'},
    'Refresh list': {zh:'刷新列表',fr:'Actualiser la liste'},
    'Import missing bundled metadata': {zh:'导入缺少的照片信息',fr:'Importer les métadonnées manquantes'},
    'Export photo metadata (JSON)': {zh:'导出照片信息（JSON）',fr:'Exporter les métadonnées (JSON)'},
    'Optimize existing images': {zh:'优化现有图片',fr:'Optimiser les images existantes'},
    'Apply watermarks to cloud previews': {zh:'为云端展示图添加水印',fr:'Appliquer le filigrane aux aperçus cloud'},
    'No cloud photographs to watermark.': {zh:'没有需要添加水印的云端照片。',fr:'Aucune photo cloud à filigraner.'},
    'Regenerate public previews with watermarks without changing originals?': {zh:'重新生成带水印的公开展示图？原图不会改变。',fr:'Régénérer les aperçus publics avec filigrane sans modifier les originaux ?'},
    'Applying watermarks': {zh:'正在添加水印',fr:'Application du filigrane'},
    'Watermarks applied': {zh:'已添加水印',fr:'Filigrane appliqué'},
    'Version history': {zh:'版本更新记录',fr:'Historique des versions'},
    'Semantic versioning (MAJOR.MINOR.PATCH): Minor (+0.1.0) for new features, Patch (+0.0.1) for fixes and refinements.': {zh:'语义化版本号（主版本.次版本.修订号）：新功能升级次版本（+0.1.0），修复与优化升级修订号（+0.0.1）。',fr:'Versionnage sémantique (MAJEUR.MINEUR.CORRECTIF) : mineur (+0.1.0) pour une nouveauté, correctif (+0.0.1) pour un ajustement ou une correction.'},
    'Generate lightweight image copies without changing originals?': {zh:'生成轻量图片副本？原图不会改变。',fr:'Générer des copies allégées sans modifier les originaux ?'},
    'All cloud images are already optimized.': {zh:'所有云端图片均已优化。',fr:'Toutes les images cloud sont déjà optimisées.'},
    'Optimizing images': {zh:'正在优化图片',fr:'Optimisation des images'},
    'Images optimized': {zh:'已优化图片',fr:'Images optimisées'},
    'Retry failed images': {zh:'请重试这些未完成的图片',fr:'Réessayez pour ces images'},
    'Preview generation failed. Use Optimize existing images to retry.': {zh:'轻量副本生成失败，可点击“优化现有图片”重试。',fr:'Échec de la génération des copies. Réessayez avec « Optimiser les images existantes ».'},
    'Database update required: run database/migrations/supabase-image-variants.sql in the Supabase SQL Editor, then retry. No images have been changed.': {zh:'需要更新数据库：请在 Supabase SQL Editor 中执行 database/migrations/supabase-image-variants.sql 后重试。尚未更改任何图片。',fr:'Mise à jour nécessaire : exécutez database/migrations/supabase-image-variants.sql dans Supabase SQL Editor, puis réessayez. Aucune image n’a été modifiée.'},
    'Edit photograph': {zh:'编辑照片',fr:'Modifier la photo'},
    'Upload a new photograph': {zh:'上传新照片',fr:'Ajouter une photo'},
    'Photographs': {zh:'张照片',fr:'photos'},
    'Title': {zh:'标题',fr:'Titre'},
    'English title capitalization is corrected when you leave this field.': {zh:'离开此输入框时，会自动规范英文标题的大小写。',fr:'La casse des titres anglais est corrigée lorsque vous quittez ce champ.'},
    'Category': {zh:'分类',fr:'Catégorie'},
    'Tags (comma separated)': {zh:'标签（用逗号分隔）',fr:'Tags (séparés par des virgules)'},
    'Find existing tags': {zh:'搜索已有标签',fr:'Rechercher les tags existants'},
    'Choose up to 12 tags, with 480 characters total.': {zh:'最多选择 12 个标签，总长度不超过 480 个字符。',fr:'Choisissez au maximum 12 tags, pour un total de 480 caractères.'},
    'Database update required: run database/migrations/supabase-upload-tags.sql in the Supabase SQL Editor, then retry.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-upload-tags.sql 后重试。',fr:'Mise à jour requise : exécutez database/migrations/supabase-upload-tags.sql dans Supabase SQL Editor, puis réessayez.'},
    'Location': {zh:'地点',fr:'Lieu'},
    'Place name': {zh:'地点名称',fr:'Nom du lieu'},
    'Country or region': {zh:'国家或地区',fr:'Pays ou région'},
    'Location confirmed. Select a country or region for reliable map grouping.': {zh:'地点已确认。请选择国家或地区，以便地图正确分组。',fr:'Lieu confirmé. Sélectionnez un pays ou une région pour le classement sur la carte.'},
    'Choose a valid country or region.': {zh:'请选择有效的国家或地区。',fr:'Choisissez un pays ou une région valide.'},
    'Enter a place name before selecting a country or region.': {zh:'请选择国家或地区前先填写地点名称。',fr:'Saisissez un lieu avant de sélectionner un pays ou une région.'},
    'Database update required: run database/migrations/supabase-location-countries.sql in the Supabase SQL Editor, then retry. Nothing has been uploaded or saved.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-location-countries.sql 后重试。尚未上传或保存任何内容。',fr:'Mise à jour requise : exécutez database/migrations/supabase-location-countries.sql dans Supabase SQL Editor, puis réessayez. Aucun fichier ni donnée n’a été enregistré.'},
    'Saved places': {zh:'常用地点',fr:'Lieux enregistrés'},
    'Choose a place': {zh:'选择地点',fr:'Choisir un lieu'},
    'Search locations': {zh:'搜索地点',fr:'Rechercher un lieu'},
    'Location candidates': {zh:'地点候选',fr:'Lieux proposés'},
    'Location confirmed': {zh:'地点已确认',fr:'Lieu confirmé'},
    'Location not confirmed': {zh:'地点待确认',fr:'Lieu non confirmé'},
    'No location selected': {zh:'尚未选择地点',fr:'Aucun lieu sélectionné'},
    'Selected location preview': {zh:'所选地点预览',fr:'Aperçu du lieu sélectionné'},
    'Open detailed map': {zh:'打开详细地图',fr:'Ouvrir la carte détaillée'},
    'Set location manually': {zh:'手动设置位置',fr:'Définir la position manuellement'},
    'Latitude': {zh:'纬度',fr:'Latitude'},
    'Longitude': {zh:'经度',fr:'Longitude'},
    'Confirm coordinates': {zh:'确认坐标',fr:'Confirmer les coordonnées'},
    'Keep location unconfirmed': {zh:'保留为待定位地点',fr:'Garder le lieu non confirmé'},
    'Enter a place name first': {zh:'请先填写地点名称',fr:'Saisissez d’abord un nom de lieu'},
    'Enter at least two characters': {zh:'请输入至少两个字符',fr:'Saisissez au moins deux caractères'},
    'Searching locations...': {zh:'正在搜索地点…',fr:'Recherche de lieux…'},
    'Select a location to confirm': {zh:'请选择并确认地点',fr:'Sélectionnez un lieu pour le confirmer'},
    'No matching location. The photo can still be saved.': {zh:'未找到匹配地点，照片仍可保存。',fr:'Aucun lieu trouvé. La photo peut être enregistrée.'},
    'Location search unavailable. The photo can still be saved.': {zh:'地点搜索暂不可用，照片仍可保存。',fr:'Recherche indisponible. La photo peut être enregistrée.'},
    'Enter valid latitude and longitude': {zh:'请输入有效的纬度和经度',fr:'Saisissez une latitude et une longitude valides'},
    'Map preview unavailable. Search or enter coordinates instead.': {zh:'地图预览暂不可用，请搜索地点或输入坐标。',fr:'Aperçu indisponible. Recherchez un lieu ou saisissez ses coordonnées.'},
    'Date taken': {zh:'拍摄日期',fr:'Date de prise de vue'},
    'Display order (lower comes first)': {zh:'显示顺序（数值越小越靠前）',fr:'Ordre d’affichage (le plus petit en premier)'},
    'Advanced ordering': {zh:'高级排序',fr:'Ordre avancé'},
    'Move up': {zh:'上移',fr:'Monter'},
    'Move down': {zh:'下移',fr:'Descendre'},
    'Normalize photo order': {zh:'整理照片顺序',fr:'Renuméroter les photos'},
    'Discard unsaved changes?': {zh:'放弃尚未保存的修改？',fr:'Abandonner les modifications non enregistrées ?'},
    'Order already used by': {zh:'此编号已被占用',fr:'Numéro déjà utilisé par'},
    'Saving inserts this photo before that position.': {zh:'保存后将插入该位置之前。',fr:'La photo sera insérée avant cette position.'},
    'This order is already used. Insert this photo before that position?': {zh:'此编号已被占用，要将这张照片插入该位置之前吗？',fr:'Ce numéro est déjà utilisé. Insérer cette photo avant cette position ?'},
    'Renumber photos as 10, 20, 30 while keeping their current sequence?': {zh:'保持当前排列，将照片编号整理为 10、20、30……？',fr:'Renuméroter les photos 10, 20, 30 sans changer leur séquence ?'},
    'Photo order normalized.': {zh:'照片顺序已整理。',fr:'Les photos ont été renumérotées.'},
    'Photo order updated.': {zh:'照片顺序已更新。',fr:'Ordre des photos mis à jour.'},
    'The order changed in another session. Refresh the list before saving.': {zh:'排序已在另一个页面中更改，请刷新列表后再保存。',fr:'L’ordre a changé dans une autre session. Actualisez la liste avant d’enregistrer.'},
    'Database update required: run database/migrations/supabase-ordering.sql in the Supabase SQL Editor, then retry. Nothing has been saved.': {zh:'需要更新数据库：请在 Supabase SQL Editor 中执行 database/migrations/supabase-ordering.sql 后重试。尚未保存任何更改。',fr:'Mise à jour nécessaire : exécutez database/migrations/supabase-ordering.sql dans Supabase SQL Editor, puis réessayez. Aucune modification enregistrée.'},
    'Published (visible in the public collection)': {zh:'已发布（在公开作品集中可见）',fr:'Publié (visible dans la galerie publique)'},
    'Save changes': {zh:'保存更改',fr:'Enregistrer les modifications'},
    'Cancel': {zh:'取消',fr:'Annuler'},
    'Delete photograph permanently': {zh:'永久删除照片',fr:'Supprimer définitivement la photo'},
    'Photo': {zh:'照片',fr:'Photo'},
    'One photo at a time, up to 20 MB. Resized to 2400 pixels and converted to JPEG, up to 10 MiB after compression. EXIF is not retained.': {zh:'每次上传一张，最大 20 MB。图片会缩放至 2400 像素并转换为 JPEG，压缩后最大 10 MiB。不会保留 EXIF 信息。',fr:'Une photo à la fois, jusqu’à 20 Mo. Redimensionnée à 2 400 pixels et convertie en JPEG, jusqu’à 10 Mio après compression. Les données EXIF ne sont pas conservées.'},
    'Upload private draft': {zh:'上传为未公开草稿',fr:'Importer comme brouillon privé'},
    'Photographs (': {zh:'照片（',fr:'Photos ('},
    'LOCATION ARCHIVE': {zh:'地点档案',fr:'ARCHIVES DES LIEUX'},
    'Photographic places': {zh:'影像中的地点',fr:'Lieux photographiés'},
    'Explore the places behind the photographs.': {zh:'探索照片背后的地点。',fr:'Explorez les lieux derrière les photos.'},
    'World map with photograph locations': {zh:'标记照片拍摄地点的世界地图',fr:'Carte du monde des lieux photographiés'},
    'Locations could not be placed': {zh:'无法定位这些地点',fr:'Ces lieux n’ont pas pu être localisés'},
    'Check that published photo locations contain a city or region name.': {zh:'请确认已发布照片的地点字段包含城市或地区名称。',fr:'Vérifiez que les lieux des photos publiées indiquent une ville ou une région.'},
    'Locating photographs...': {zh:'正在定位照片…',fr:'Localisation des photos…'},
    'PHOTOGRAPHER': {zh:'摄影师',fr:'PHOTOGRAPHE'},
    'Published': {zh:'已发布',fr:'Publié'},
    'Unpublished (public image file)': {zh:'未发布（图片文件仍公开）',fr:'Non publié (fichier image public)'},
    'Unpublished / private draft': {zh:'未发布 / 私人草稿',fr:'Non publié / brouillon privé'},
    'Edit': {zh:'编辑',fr:'Modifier'},
    'Connecting to Supabase...': {zh:'正在连接 Supabase…',fr:'Connexion à Supabase…'},
    'Registration is closed. Only the configured administrator can edit.': {zh:'注册已关闭。只有指定管理员可以进行编辑。',fr:'Les inscriptions sont fermées. Seul l’administrateur configuré peut modifier le contenu.'},
    'This account does not have administrator access.': {zh:'此账号没有管理员权限。',fr:'Ce compte ne dispose pas des droits administrateur.'},
    'Metadata export includes saved cloud photographs (including drafts) and bundled defaults, not image files or unsaved edits. Keep backups private.': {zh:'元数据导出包含已保存的云端照片（包括草稿）及内置默认信息，不包含图片或未保存的编辑。请妥善保管备份。',fr:'L’export de métadonnées inclut les photos enregistrées et les valeurs intégrées, mais pas les images ni les modifications non enregistrées. Gardez les sauvegardes privées.'},
    'Full backup and restore': {zh:'完整备份与恢复',fr:'Sauvegarde complète et restauration'},
    'Backups contain private drafts and images. Uploaded images were compressed; keep camera originals separately. Large backups are split into ZIP volumes of at most 256 MiB each. Allow multiple downloads if your browser asks, and select all volumes together to restore.': {zh:'备份包含私人草稿和图片，请妥善保管。上传图片已压缩，请另存相机原片。大型备份会拆分为多个 ZIP 分卷，每卷不超过 256 MiB。如浏览器询问，请允许多个下载；恢复时请一次选择全部分卷。',fr:'Les sauvegardes contiennent des brouillons privés et des images. Les images envoyées sont compressées ; conservez les originaux. Les grandes sauvegardes sont divisées en volumes ZIP de 256 Mio maximum. Autorisez les téléchargements multiples si le navigateur le demande et sélectionnez tous les volumes pour restaurer.'},
    'Download full backup': {zh:'下载完整备份',fr:'Télécharger la sauvegarde complète'},
    'Backing up images: {current} / {total}': {zh:'正在备份图片：{current} / {total}',fr:'Sauvegarde des images : {current} / {total}'},
    'Backup file': {zh:'备份文件',fr:'Fichier de sauvegarde'},
    'Backup files': {zh:'备份文件（可多选）',fr:'Fichiers de sauvegarde'},
    'Preview restore': {zh:'预览恢复',fr:'Prévisualiser la restauration'},
    'Restore after confirmation': {zh:'确认后恢复',fr:'Restaurer après confirmation'},
    'Photos to restore': {zh:'查看将要恢复的照片',fr:'Voir les photos à restaurer'},
    'Overwrite existing photo': {zh:'覆盖已有照片',fr:'Remplacer la photo existante'},
    'Restore as private draft': {zh:'恢复为私人草稿',fr:'Restaurer comme brouillon privé'},
    'Restore the previewed photos? Existing metadata may be overwritten.': {zh:'确定恢复预览中的照片吗？现有照片信息可能被覆盖。',fr:'Restaurer les photos prévisualisées ? Les métadonnées existantes peuvent être remplacées.'},
    'Restore preview: {existing} existing photos overwritten, {added} missing photos restored as private drafts, {skipped} skipped. Existing publication states and photos outside the backup are preserved. Restored photos follow backup order; other photos follow afterwards.': {zh:'恢复预览：覆盖 {existing} 张已有照片，恢复 {added} 张缺失照片为私人草稿，跳过 {skipped} 张。保留已有照片的公开状态及备份以外的照片；恢复的照片按备份排序，其他照片排在后面。',fr:'Aperçu : {existing} photos existantes remplacées, {added} photos restaurées comme brouillons privés, {skipped} ignorées. La publication actuelle et les autres photos sont conservées. Les photos restaurées suivent l’ordre de la sauvegarde, puis les autres.'},
    'Review the restore preview before confirming.': {zh:'请检查恢复预览后再确认。',fr:'Vérifiez l’aperçu avant de confirmer.'},
    'Bundled image needs manual deployment': {zh:'内置图片需要手动重新部署',fr:'Image intégrée à redéployer manuellement'},
    'Image missing or invalid in Storage': {zh:'存储中的图片缺失或无效',fr:'Image absente ou invalide dans le stockage'},
    'Restore completed: {restored} photos. {skipped} skipped.': {zh:'恢复完成：{restored} 张，跳过 {skipped} 张。',fr:'Restauration terminée : {restored} photos, {skipped} ignorées.'},
    'Full backup download requested. Check your downloads and keep it private.': {zh:'已请求下载完整备份，请检查下载并妥善保管。',fr:'Téléchargement de la sauvegarde demandé. Vérifiez vos téléchargements et gardez-la privée.'},
    'Requested {count} backup volume downloads. Allow all downloads and verify every part using Preview restore.': {zh:'已请求下载 {count} 个备份分卷。请允许所有下载，并使用“预览恢复”检查全部分卷。',fr:'Téléchargement de {count} volumes demandé. Autorisez tous les téléchargements et vérifiez chaque partie avec l’aperçu de restauration.'},
    'Backup volume download requested: {part}': {zh:'已请求下载备份分卷：{part}',fr:'Téléchargement du volume demandé : {part}'},
    'Choose a backup file first.': {zh:'请先选择备份文件。',fr:'Choisissez d’abord un fichier de sauvegarde.'},
    'Photographs changed during backup. Pause editing and retry.': {zh:'备份期间照片发生更改，请暂停编辑后重试。',fr:'Les photos ont changé pendant la sauvegarde. Suspendez les modifications et réessayez.'},
    'Photographs changed after the restore preview. Preview again.': {zh:'预览后照片发生更改，请重新预览。',fr:'Les photos ont changé après l’aperçu. Prévisualisez à nouveau.'},
    'Database update required: run database/migrations/supabase-backup-restore.sql before restoring.': {zh:'恢复前需要在 Supabase SQL Editor 执行 database/migrations/supabase-backup-restore.sql。',fr:'Avant la restauration, exécutez database/migrations/supabase-backup-restore.sql dans Supabase SQL Editor.'},
    'Invalid photograph in backup.': {zh:'备份中的照片信息无效。',fr:'Photo invalide dans la sauvegarde.'},
    'Invalid backup photograph list.': {zh:'备份中的照片列表无效。',fr:'Liste de photos de sauvegarde invalide.'},
    'Duplicate photograph in backup.': {zh:'备份中存在重复照片。',fr:'Photo en double dans la sauvegarde.'},
    'Invalid bundled image name.': {zh:'内置图片文件名无效。',fr:'Nom d’image intégrée invalide.'},
    'Bundled image unavailable': {zh:'内置图片不可用',fr:'Image intégrée indisponible'},
    'Invalid ZIP archive.': {zh:'ZIP 备份文件无效。',fr:'Archive ZIP invalide.'},
    'Unsupported or oversized ZIP archive.': {zh:'ZIP 备份不受支持或过大。',fr:'Archive ZIP non prise en charge ou trop volumineuse.'},
    'Invalid ZIP directory.': {zh:'ZIP 目录无效。',fr:'Répertoire ZIP invalide.'},
    'Unsupported ZIP entry.': {zh:'ZIP 文件项不受支持。',fr:'Entrée ZIP non prise en charge.'},
    'Invalid ZIP entry name.': {zh:'ZIP 文件名无效。',fr:'Nom d’entrée ZIP invalide.'},
    'Backup exceeds the 512 MiB browser limit.': {zh:'备份超过浏览器 512 MiB 上限。',fr:'La sauvegarde dépasse la limite de 512 Mio du navigateur.'},
    'Backup exceeds the browser limit.': {zh:'备份超过浏览器上限。',fr:'La sauvegarde dépasse la limite du navigateur.'},
    'Image is empty': {zh:'图片文件为空',fr:'Image vide'},
    'Invalid JPEG image': {zh:'JPEG 图片无效',fr:'Image JPEG invalide'},
    'ZIP entry failed checksum': {zh:'ZIP 文件条目校验失败',fr:'Échec du contrôle d’une entrée ZIP'},
    'Invalid backup volume limit.': {zh:'备份分卷大小限制无效。',fr:'Limite de volume de sauvegarde invalide.'},
    'Backup metadata exceeds a single volume.': {zh:'备份元数据过大，无法放入单个分卷。',fr:'Les métadonnées dépassent la taille d’un volume.'},
    'Backup metadata exceeds the 32 MiB limit.': {zh:'备份元数据超过 32 MiB 上限。',fr:'Les métadonnées dépassent la limite de 32 Mio.'},
    'Backup contains too many files.': {zh:'备份文件数量超过限制。',fr:'La sauvegarde contient trop de fichiers.'},
    'Backup volume exceeds the 256 MiB limit.': {zh:'备份分卷超过 256 MiB 限制。',fr:'Le volume dépasse la limite de 256 Mio.'},
    'A backup image is too large for one volume.': {zh:'单张图片超过分卷容量限制。',fr:'Une image dépasse la taille maximale d’un volume.'},
    'Invalid backup manifest.': {zh:'备份清单无效。',fr:'Manifeste de sauvegarde invalide.'},
    'Select ZIP volumes only, or one legacy metadata JSON file.': {zh:'请只选择 ZIP 分卷，或只选择一个旧版元数据 JSON 文件。',fr:'Sélectionnez uniquement les volumes ZIP ou un seul ancien fichier JSON.'},
    'Do not mix legacy backups and ZIP volumes.': {zh:'请勿混合选择旧版备份和 ZIP 分卷。',fr:'Ne mélangez pas les anciennes sauvegardes et les volumes ZIP.'},
    'Invalid or oversized backup volume.': {zh:'备份分卷无效或超过大小限制。',fr:'Volume invalide ou trop volumineux.'},
    'Invalid or incomplete backup volumes.': {zh:'备份分卷无效或不完整。',fr:'Volumes de sauvegarde invalides ou incomplets.'},
    'Backup volumes are missing, duplicated, or from different backups.': {zh:'备份分卷缺失、重复或来自不同备份。',fr:'Volumes manquants, en double ou issus de sauvegardes différentes.'},
    'Backup contains duplicate image entries.': {zh:'备份中存在重复的图片文件。',fr:'La sauvegarde contient des entrées d’image en double.'},
    'Backup restore support is unavailable.': {zh:'备份恢复功能不可用。',fr:'La restauration des sauvegardes est indisponible.'},
    'Preview a restorable backup first.': {zh:'请先预览可以恢复的备份。',fr:'Prévisualisez d’abord une sauvegarde restaurable.'},
    'Restore response could not be confirmed.': {zh:'无法确认恢复结果。',fr:'Le résultat de la restauration n’a pas pu être confirmé.'},
    'Check the photo list before retrying.': {zh:'请先检查照片列表，再重试。',fr:'Vérifiez la liste des photos avant de réessayer.'},
    'Storage objects may need review': {zh:'可能需要检查以下存储对象',fr:'Objets de stockage à vérifier'},
    'Unsupported metadata backup.': {zh:'不支持此元数据备份。',fr:'Sauvegarde de métadonnées non prise en charge.'},
    'Backup belongs to a different project.': {zh:'此备份属于其他项目。',fr:'Cette sauvegarde appartient à un autre projet.'},
    'Unsupported backup or different project.': {zh:'备份格式不受支持或属于其他项目。',fr:'Sauvegarde non prise en charge ou issue d’un autre projet.'},
    'Invalid backup image entry.': {zh:'备份中的图片记录无效。',fr:'Entrée d’image invalide dans la sauvegarde.'},
    'Backup image failed verification': {zh:'备份图片校验失败',fr:'Échec de vérification de l’image sauvegardée'},
    'Backup contains unlisted files.': {zh:'备份包含未列出的文件。',fr:'La sauvegarde contient des fichiers non répertoriés.'},
    'Backup is missing image': {zh:'备份缺少图片',fr:'Image absente de la sauvegarde'},
    'Use Published in the editor to publish or unpublish any work. New uploads start as private drafts; unpublished bundled images are not private files. Keep original photos backed up.': {zh:'在编辑器中使用“已发布”来发布或撤下作品。新上传的照片默认是私人草稿；取消发布的内置图片并非私有文件。请备份原始照片。',fr:'Utilisez « Publié » dans l’éditeur pour publier ou retirer une œuvre. Les nouveaux envois sont des brouillons privés ; les images intégrées non publiées ne sont pas privées. Conservez une sauvegarde des originaux.'},
    'Import adds metadata for the 25 bundled photographs without overwriting edits. Existing image files remain on Netlify.': {zh:'导入会为 25 张内置照片添加信息，不会覆盖已有编辑。现有图片文件仍保存在 Netlify。',fr:'L’import ajoute les métadonnées des 25 photos intégrées sans écraser les modifications. Les fichiers image restent sur Netlify.'},
    'All Works': {zh:'全部作品',fr:'Toutes les œuvres'},
    'Nature': {zh:'自然',fr:'Nature'},
    'Street': {zh:'街头',fr:'Rue'},
    'Everyday Life': {zh:'日常生活',fr:'Vie quotidienne'},
    'Architecture': {zh:'建筑',fr:'Architecture'},
    'No matching photographs': {zh:'没有匹配的照片',fr:'Aucune photo correspondante'},
    'Photography categories': {zh:'摄影分类',fr:'Catégories photographiques'},
    'Additional filters': {zh:'其他筛选',fr:'Filtres supplémentaires'},
    'Tag': {zh:'标签',fr:'Tag'},
    'All tags': {zh:'所有标签',fr:'Tous les tags'},
    'Filter by tag': {zh:'按标签筛选',fr:'Filtrer par tag'},
    'All locations': {zh:'所有地点',fr:'Tous les lieux'},
    'Filter by location': {zh:'按地点筛选',fr:'Filtrer par lieu'},
    'Find a moment': {zh:'寻找一个瞬间',fr:'Rechercher un instant'},
    'Search photos, tags or locations': {zh:'搜索照片、标签或地点',fr:'Rechercher des photos, tags ou lieux'},
    'Filtered by': {zh:'当前筛选',fr:'Filtré par'},
    'Clear all': {zh:'清除全部',fr:'Tout effacer'},
    'No moments found': {zh:'没有找到相关瞬间',fr:'Aucun instant trouvé'},
    'View all works': {zh:'查看全部作品',fr:'Voir toutes les œuvres'},
    'View previous photograph': {zh:'查看上一张照片',fr:'Voir la photo précédente'},
    'View next photograph': {zh:'查看下一张照片',fr:'Voir la photo suivante'},
    'Previous slide': {zh:'上一张幻灯片',fr:'Diapositive précédente'},
    'Next slide': {zh:'下一张幻灯片',fr:'Diapositive suivante'},
    'Previous photograph': {zh:'上一张照片',fr:'Photo précédente'},
    'Next photograph': {zh:'下一张照片',fr:'Photo suivante'},
    'Close photograph': {zh:'关闭照片',fr:'Fermer la photo'},
    'Black-and-white photograph of a bird on a wire against the sky': {zh:'天空背景下，鸟儿停在电线上的黑白照片',fr:'Photographie en noir et blanc d’un oiseau sur un fil devant le ciel'},
    'Selected photographs': {zh:'精选照片',fr:'Photos choisies'},
    'This week': {zh:'本周动态',fr:'Cette semaine'},
    'NEW THIS WEEK': {zh:'本周新作',fr:'NOUVEAUTÉS DE LA SEMAINE'},
    'This week in photographs': {zh:'本周影像',fr:'Cette semaine en images'},
    'A few places, moments, and photographs from this week.': {zh:'这一周走过的地方、遇见的片刻与拍下的照片。',fr:'Quelques lieux, instants et photographies de cette semaine.'},
    'Close weekly update': {zh:'关闭本周动态',fr:'Fermer les nouvelles de la semaine'},
    'Location not specified': {zh:'未注明地点',fr:'Lieu non précisé'},
    'THE VISUAL ARCHIVE': {zh:'视觉档案',fr:'ARCHIVES VISUELLES'},
    'A DIFFERENT PERSPECTIVE': {zh:'另一种视角',fr:'UN AUTRE REGARD'},
    'The collected moments': {zh:'收集而来的瞬间',fr:'Instants recueillis'},
    'Open skies, quiet waters, and the world beyond the city.': {zh:'开阔的天空、平静的水面，以及城市之外的世界。',fr:'Ciels ouverts, eaux calmes et monde au-delà de la ville.'},
    'Human moments within the rhythms of the city.': {zh:'城市节奏中的人间片刻。',fr:'Des instants humains au rythme de la ville.'},
    'Small observations from everyday life.': {zh:'来自日常生活的细微观察。',fr:'De petites observations du quotidien.'},
    'Finding order between light, lines, and space.': {zh:'在光线、线条与空间之间寻找秩序。',fr:'Trouver un équilibre entre lumière, lignes et espace.'},
    'A conversation with the world, one frame at a time.': {zh:'以一帧一帧的影像，与世界对话。',fr:'Un dialogue avec le monde, image après image.'},
    'BEHIND THE LENS': {zh:'镜头之后',fr:'DERRIÈRE L’OBJECTIF'},
    'Beyond the frame': {zh:'画面之外',fr:'Au-delà du cadre'},
    'STAY CURIOUS. KEEP WANDERING.': {zh:'保持好奇，继续漫游。',fr:'RESTEZ CURIEUX. CONTINUEZ À EXPLORER.'},
    'PHOTO JOURNAL': {zh:'摄影日记',fr:'JOURNAL PHOTO'},
    'Get in touch': {zh:'联系我',fr:'Me contacter'},
    "LET'S CONNECT": {zh:'保持联系',fr:'RESTONS EN CONTACT'},
    'For collaborations, prints, or simply to say hello.': {zh:'欢迎洽谈合作、照片冲印，或只是打个招呼。',fr:'Pour collaborer, commander des tirages ou simplement dire bonjour.'},
    'Add me by WeChat ID': {zh:'可通过微信号添加我',fr:'Ajoutez-moi avec mon identifiant WeChat'},
    'Rednote': {zh:'小红书',fr:'Rednote'},
    'Find me by Rednote ID': {zh:'可通过小红书号搜索我',fr:'Retrouvez-moi avec mon identifiant Rednote'},
    'Perspectives': {zh:'视角',fr:'Perspectives'},
    'Tags': {zh:'标签',fr:'Tags'},
    'Recent photographs': {zh:'近期作品',fr:'Photos récentes'},
    'Moments worth pausing for': {zh:'值得驻足的瞬间',fr:'Des instants qui méritent une pause'},
    'All works': {zh:'全部作品',fr:'Toutes les œuvres'},
    'Explore the collection': {zh:'浏览作品集',fr:'Explorer la collection'},
    'PERSONAL ARCHIVE / VISUAL JOURNAL': {zh:'个人档案 / 视觉日记',fr:'ARCHIVES PERSONNELLES / JOURNAL VISUEL'},
    'The extraordinary in the everyday.': {zh:'于日常之中，发现非凡。',fr:'L’extraordinaire au cœur du quotidien.'},
    'A LIFE THROUGH THE LENS': {zh:'镜头记录生活',fr:'UNE VIE À TRAVERS L’OBJECTIF'},
    'Quiet moments.': {zh:'静谧片刻。',fr:'Instants silencieux.'},
    'Lasting impressions.': {zh:'留下长久印象。',fr:'Impressions durables.'},
    'MOMENTS, NOT JUST PHOTOGRAPHS.': {zh:'记录瞬间，不止于照片。',fr:'DES INSTANTS, BIEN PLUS QUE DES PHOTOS.'},
    'SELECTED MOMENTS': {zh:'精选瞬间',fr:'INSTANTS CHOISIS'},
    'Slow down. Look closer.': {zh:'慢下来，再靠近一些。',fr:'Ralentissez. Regardez de plus près.'},
    'Photography, everyday life, and the person behind the lens.': {zh:'摄影、日常生活，以及镜头背后的人。',fr:'Photographie, vie quotidienne et personne derrière l’objectif.'},
    'About the photographer': {zh:'关于摄影师',fr:'À propos du photographe'},
    'About Jiaqi': {zh:'关于 Jiaqi',fr:'À propos de Jiaqi'},
    'SHANGHAI, CHINA': {zh:'中国上海',fr:'SHANGHAI, CHINE'},
    'About & contact': {zh:'关于与联系',fr:'À propos et contact'},
    'No location data yet': {zh:'暂时没有地点信息',fr:'Aucune donnée de localisation pour le moment'},
    'Add a city or region to a published photograph to place it on the map.': {zh:'为已发布的照片填写城市或地区，即可在地图上标记。',fr:'Ajoutez une ville ou une région à une photo publiée pour la placer sur la carte.'},
    'Map data © OpenStreetMap contributors': {zh:'地图数据 © OpenStreetMap 贡献者',fr:'Données cartographiques © contributeurs OpenStreetMap'},
    'Switch to 3D globe': {zh:'切换到三维地球',fr:'Passer au globe 3D'},
    'Switch to flat map': {zh:'切换到平面地图',fr:'Passer à la carte 2D'},
    'View the Moon': {zh:'查看月球',fr:'Voir la Lune'},
    'Return to Earth': {zh:'返回地球',fr:'Revenir sur Terre'},
    'View Apollo 11 photographs': {zh:'查看阿波罗 11 号照片',fr:'Voir les photographies d’Apollo 11'},
    'THE MOON / LOCATION': {zh:'月球 / 地点',fr:'LA LUNE / LIEU'},
    'Apollo 11 · Tranquility Base': {zh:'阿波罗 11 号 · 静海基地',fr:'Apollo 11 · Base de la Tranquillité'},
    'Close location': {zh:'关闭地点',fr:'Fermer le lieu'},
    'Astronaut bootprint on the lunar surface': {zh:'月球表面的宇航员靴印',fr:'Empreinte de botte d’un astronaute sur la Lune'},
    'Easter egg: this photograph was taken by NASA, not by me.': {zh:'这张不是我拍的。',fr:'Œuf de Pâques : cette photographie vient de la NASA, pas de moi.'},
    'Zoom in': {zh:'放大地图',fr:'Zoom avant'},
    'Zoom out': {zh:'缩小地图',fr:'Zoom arrière'},
    'Photograph detail': {zh:'照片细节',fr:'Détail de la photographie'},
    'Image zoom': {zh:'照片缩放',fr:'Zoom de la photographie'},
    'Zoom photograph in': {zh:'放大照片',fr:'Agrandir la photographie'},
    'Zoom photograph out': {zh:'缩小照片',fr:'Réduire la photographie'},
    'Fit photograph': {zh:'显示完整照片',fr:'Afficher toute la photographie'},
    'Image pixel scale': {zh:'图像像素比例',fr:'Échelle des pixels de l’image'},
    'Rate this photograph': {zh:'为这张照片评分',fr:'Noter cette photographie'},
    '1 out of 5': {zh:'5 分中的 1 分',fr:'1 sur 5'},
    '2 out of 5': {zh:'5 分中的 2 分',fr:'2 sur 5'},
    '3 out of 5': {zh:'5 分中的 3 分',fr:'3 sur 5'},
    '4 out of 5': {zh:'5 分中的 4 分',fr:'4 sur 5'},
    '5 out of 5': {zh:'5 分中的 5 分',fr:'5 sur 5'},
    'Try another hobby.': {zh:'摄影的第一桶金是卖相机',fr:'Essaie un autre passe-temps.'},
    'Poor camera you have.': {zh:'相机问题',fr:'C’est la faute de l’appareil.'},
    'Fine, just fine.': {zh:'NPC',fr:'Ça va, sans plus.'},
    'Not bad.': {zh:'行',fr:'Pas mal.'},
    'Like it.': {zh:'不错',fr:'J’aime bien.'},
    'Your rating is saved only in this browser.': {zh:'你的评分仅保存在此浏览器中。',fr:'Votre note est enregistrée uniquement dans ce navigateur.'},
    'One rating per photograph. You can change your score later.': {zh:'每张照片可评一次，之后可以修改分数。',fr:'Une note par photo, modifiable à tout moment.'},
    'Could not save your rating on this device.': {zh:'无法在此设备上保存评分。',fr:'Impossible d’enregistrer votre note sur cet appareil.'},
    'Community rating': {zh:'社区评分',fr:'Note de la communauté'},
    'Community summary appears after five ratings.': {zh:'累计达到 5 份评分后显示社区统计。',fr:'La moyenne apparaît à partir de cinq notes.'},
    'Community ratings could not be loaded. Please try again later.': {zh:'暂时无法读取社区评分，请稍后重试。',fr:'Impossible de charger les notes. Réessayez plus tard.'},
    'Community rating could not be submitted. Your score is saved on this browser.': {zh:'社区评分提交失败，你的分数已保存在此浏览器中。',fr:'Envoi impossible. Votre note reste enregistrée dans ce navigateur.'},
    'Community ratings are not configured yet. Please try again later.': {zh:'社区评分尚未完成配置，请稍后重试。',fr:'Les notes communautaires ne sont pas encore configurées. Réessayez plus tard.'},
    'Retry sending rating': {zh:'重试提交评分',fr:'Réessayer d’envoyer la note'},
    'Submit my saved rating': {zh:'提交我之前保存的评分',fr:'Envoyer ma note enregistrée'},
    '12 ratings': {zh:'12 份评分',fr:'12 notes'},
    'Preview · sample data, not real ratings': {zh:'预览 · 示例数据，并非真实评分',fr:'Aperçu · données fictives, pas de vraies notes'},
    'Reset map': {zh:'重置地图视图',fr:'Réinitialiser la carte'},
    'Map controls': {zh:'地图缩放控制',fr:'Commandes de la carte'},
    'Map locations': {zh:'地图地点',fr:'Lieux sur la carte'},
    'The world map could not be loaded. Please check your connection and try again.': {zh:'世界地图加载失败，请检查网络后重试。',fr:'La carte du monde n’a pas pu être chargée. Vérifiez votre connexion et réessayez.'},
    'View photographs from ': {zh:'查看拍摄于 ',fr:'Voir les photos prises à '},
    'photographs': {zh:'张照片',fr:'photos'},
    'No footprints here yet': {zh:'这里暂时还没有内容',fr:'Il n’y a encore rien ici'},
    'Unable to load the next photographs. Please check your connection and try again.': {zh:'无法加载接下来的照片，请检查网络后重试。',fr:'Impossible de charger les photos suivantes. Vérifiez votre connexion et réessayez.'},
    'Working...': {zh:'处理中…',fr:'Traitement en cours…'},
    'Cloud connection unavailable. Reload to retry.': {zh:'云端连接不可用，请重新加载后重试。',fr:'Connexion cloud indisponible. Rechargez la page et réessayez.'}
    ,'Loading published photographs...': {zh:'正在加载已发布的照片…',fr:'Chargement des photos publiées…'}
    ,'The request failed. Please retry.': {zh:'请求失败，请重试。',fr:'La requête a échoué. Veuillez réessayer.'}
    ,'Administrator sign in is required.': {zh:'请先以管理员身份登录。',fr:'Connectez-vous en tant qu’administrateur.'}
    ,'Saved to the cloud. Public changes are visible on the next page load.': {zh:'已保存到云端。公开页面将在下次加载时显示更改。',fr:'Enregistré dans le cloud. Les modifications publiques apparaîtront au prochain chargement.'}
    ,'Bundled metadata imported. Existing edits were preserved.': {zh:'已导入内置照片信息，现有编辑内容已保留。',fr:'Métadonnées intégrées importées. Les modifications existantes ont été conservées.'}
    ,'Private draft uploaded. Edit its details and check Published to release it.': {zh:'私人草稿已上传。编辑详情并勾选“已发布”即可公开。',fr:'Brouillon privé importé. Modifiez ses détails et cochez « Publié » pour le rendre public.'}
    ,'Select a photograph first.': {zh:'请先选择一张照片。',fr:'Sélectionnez d’abord une photo.'}
    ,'Nothing was saved. Check your permissions.': {zh:'没有保存任何内容，请检查权限。',fr:'Rien n’a été enregistré. Vérifiez vos autorisations.'}
    ,'Only cloud uploads can be deleted here.': {zh:'这里只能删除上传到云端的照片。',fr:'Seules les photos envoyées dans le cloud peuvent être supprimées ici.'}
    ,'Photograph deleted.': {zh:'照片已删除。',fr:'Photo supprimée.'}
    ,'List refreshed.': {zh:'列表已刷新。',fr:'Liste actualisée.'}
    ,'Signed out.': {zh:'已退出登录。',fr:'Vous êtes déconnecté.'}
    ,'Supabase library could not load. Check your connection and reload.': {zh:'Supabase 库加载失败，请检查网络并重新加载。',fr:'La bibliothèque Supabase n’a pas pu être chargée. Vérifiez votre connexion et rechargez la page.'}
    ,'This account is not the administrator.': {zh:'此账号不是配置的管理员。',fr:'Ce compte n’est pas l’administrateur configuré.'}
    ,'Shanghai, China': {zh:'上海，中国',fr:'Shanghai, Chine'}
    ,'Shanghai, China / PHOTOGRAPHER': {zh:'上海，中国 / 摄影师',fr:'Shanghai, Chine / PHOTOGRAPHE'}
    ,'PHOTOGRAPHER / PHOTO JOURNAL': {zh:'摄影师 / 摄影日记',fr:'PHOTOGRAPHE / JOURNAL PHOTO'}
    ,"I'm Jiaqi Li, a photographer based in Shanghai.": {zh:'我叫 Jiaqi Li，是一名常驻上海的摄影师。',fr:'Je suis Jiaqi Li, photographe basé à Shanghai.'}
    ,"I'm Jiaqi Li, a photographer based in Shanghai. My work focuses on black-and-white street photography, urban life, and light and shadow. I photograph with a Leica M9 paired with a 35mm lens and a Hasselblad 503CX paired with an 80mm lens. Working primarily in Shanghai and surrounding cities, I create images defined by strong contrast, geometric composition, and a quiet attention to human moments. Through a minimalist visual language, I explore the relationship between people, architecture, and atmosphere.\n\nAlongside my photographic practice, I'm building a platform to share ongoing projects, photobooks, and curated series. My work is driven by consistency, observation, and storytelling — creating images that are both visually striking and emotionally grounded.": {zh:'我叫 Jiaqi Li，是一名常驻上海的摄影师。我的创作聚焦于黑白街头摄影、城市生活、光线与阴影。我使用 Leica M9 搭配一支 35mm 镜头，以及 Hasselblad 503CX 搭配一支 80mm 镜头进行创作，主要活动于上海及周边城市。强烈的对比、几何构图，以及对人间片刻的静默观察，构成了我影像的特点。我以极简的视觉语言，探索人与建筑、氛围之间的关系。\n\n在摄影创作之外，我也在搭建一个分享持续项目、摄影书和精选系列的平台。我的创作以持续观察、专注和叙事为核心，尝试让影像兼具视觉张力与情感温度。',fr:'Je suis Jiaqi Li, photographe basé à Shanghai. Mon travail explore la photographie de rue en noir et blanc, la vie urbaine, la lumière et l’ombre. Je photographie avec un Leica M9 équipé d’un objectif de 35 mm et un Hasselblad 503CX équipé d’un objectif de 80 mm, principalement à Shanghai et dans les villes voisines. Les contrastes marqués, les compositions géométriques et une attention discrète aux instants humains caractérisent mes images. À travers un langage visuel minimaliste, j’explore les liens entre les personnes, l’architecture et l’atmosphère.\n\nEn parallèle de ma pratique photographique, je développe une plateforme dédiée au partage de projets en cours, de livres photo et de séries sélectionnées. Mon travail repose sur la régularité, l’observation et la narration, afin de créer des images à la fois visuellement fortes et profondément sensibles.'}
  };
  let language = 'en';
  const sourceTexts = new WeakMap();
  const sourceAttributes = new WeakMap();
  try {
    const stored = localStorage.getItem(storageKey);
    if (['en','zh','fr'].includes(stored)) language = stored;
  } catch (error) {
    console.warn('Language preference could not be read:',error);
  }
  function t(value) {
    if (language === 'en') return value;
    if (translations[value]?.[language]) return translations[value][language];
    if (String(value).startsWith('View photograph: ')) return `${t('View photograph')}: ${String(value).slice('View photograph: '.length)}`;
    if (String(value).startsWith('Photographs (')) return `${translations['Photographs ('][language]}${String(value).slice('Photographs ('.length)}`;
    if (String(value).startsWith('View photographs from ')) return `${language === 'zh' ? '查看拍摄于 ' : 'Voir les photos prises à '}${String(value).slice('View photographs from '.length)}`;
    return value;
  }
  function countPhotos(count) {
    const total = Number(count);
    if (language === 'zh') return `${total} 张照片`;
    if (language === 'fr') return `${total} photo${total === 1 ? '' : 's'}`;
    return `${total} photograph${total === 1 ? '' : 's'}`;
  }
  function countRatings(count) {
    const total=Number(count);
    if (language==='zh') return `${total} 份评分`;
    if (language==='fr') return `${total} note${total===1?'':'s'}`;
    return `${total} rating${total===1?'':'s'}`;
  }
  function locationLabel(location,count) {
    if (language === 'zh') return `查看 ${location} 的 ${countPhotos(count)}`;
    if (language === 'fr') return `Voir ${countPhotos(count)} à ${location}`;
    return `View ${countPhotos(count)} from ${location}`;
  }
  function apply(root = document) {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parent = node.parentElement;
      if (!parent || parent.closest('.photo-card,.photo-caption,.photo-meta,.tags,.tag-option,.detail-info h2,.detail-info>p:not(.source-label),.admin-item h3,.admin-location,.map-marker,.map-place-name,.guestbook-entry')) continue;
      if (!sourceTexts.has(node)) sourceTexts.set(node,node.nodeValue);
      const original = sourceTexts.get(node);
      const leading = original.match(/^\s*/)?.[0] || '';
      const trailing = original.match(/\s*$/)?.[0] || '';
      const content = original.trim();
      const translated = t(content);
      node.nodeValue = leading + translated + trailing;
    }
    if (root instanceof Element || root instanceof Document) {
      const elements = root instanceof Element ? [root,...root.querySelectorAll('[aria-label],[title],[placeholder]')] : [...root.querySelectorAll('[aria-label],[title],[placeholder]')];
      for (const element of elements) {
        let originals=sourceAttributes.get(element);
        if (!originals) { originals=new Map(); sourceAttributes.set(element,originals); }
        for (const attribute of ['aria-label','title','placeholder']) {
          const value = element.getAttribute(attribute);
          if (!value) continue;
          const sourceKey=`i18n${attribute.split('-').map(part=>part[0].toUpperCase()+part.slice(1)).join('')}`;
          const source=element.dataset[sourceKey] || originals.get(attribute) || value;
          originals.set(attribute,source);
          element.dataset[sourceKey]=source;
          element.setAttribute(attribute,t(source));
        }
      }
    }
    document.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-checked',String(button.dataset.language===language)));
  }
  function set(next) {
    if (!['en','zh','fr'].includes(next) || next === language) return;
    language = next;
    try { localStorage.setItem(storageKey,language); }
    catch (error) { console.warn('Language preference could not be saved:',error); }
    apply();
    window.dispatchEvent(new CustomEvent('languagechange',{detail:{language}}));
  }
  function closeMenu() {
    document.querySelector('#language-menu').hidden = true;
    document.querySelector('#language-toggle').setAttribute('aria-expanded','false');
  }
  document.addEventListener('click',event=>{
    const toggle = event.target.closest('#language-toggle');
    const option = event.target.closest('[data-language]');
    const menu = document.querySelector('#language-menu');
    if (toggle) {
      menu.hidden = !menu.hidden;
      toggle.setAttribute('aria-expanded',String(!menu.hidden));
      if (!menu.hidden) menu.querySelector('[aria-checked="true"]').focus();
    } else if (option) {
      set(option.dataset.language);
      closeMenu();
      document.querySelector('#language-toggle').focus();
    } else if (menu && !menu.hidden && !event.target.closest('.language-control')) {
      closeMenu();
    }
  });
  document.addEventListener('keydown',event=>{
    const menu = document.querySelector('#language-menu');
    const toggle = document.querySelector('#language-toggle');
    const options = [...menu.querySelectorAll('[data-language]')];
    if (event.target === toggle && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault();
      menu.hidden = false;
      toggle.setAttribute('aria-expanded','true');
      options[event.key==='ArrowDown'?0:options.length-1].focus();
    } else if (!menu.hidden && event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      toggle.focus();
    } else if (menu.contains(event.target) && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const current = options.indexOf(event.target);
      const next = event.key==='Home'?0:event.key==='End'?options.length-1:
        (current + (event.key==='ArrowDown'?1:-1) + options.length) % options.length;
      options[next].focus();
    }
  });
  document.addEventListener('focusin',event=>{
    if (!event.target.closest('.language-control')) closeMenu();
  });
  const locale = () => (language === 'zh' ? 'zh-CN' : language);
  window.siteI18n = {apply,set,t,locale,countPhotos,countRatings,locationLabel,get language(){return language;}};
})();