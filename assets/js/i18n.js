// Author: Jiaqi LI
(() => {
  const storageKey = 'jiaqi-photo-language';
  const translations = {
    'A NOTE FROM YOU': {zh:'来自你的留言',fr:'UN MOT DE VOUS',ja:'あなたからのひとこと'},
    'Guestbook': {zh:'留言板',fr:'Livre d’or',ja:'ゲストブック'},
    'Guestbook is unavailable. Please reload.': {zh:'留言板暂不可用，请重新加载页面。',fr:'Le livre d’or est indisponible. Rechargez la page.',ja:'ゲストブックは現在利用できません。ページを再読み込みしてください。'},
    'A quiet space to share a thought, a memory, or simply say hello.': {zh:'留下一点想法、一段回忆，或简单地说声你好。',fr:'Un espace tranquille pour partager une pensée, un souvenir ou simplement dire bonjour.',ja:'感想や思い出、ちょっとした挨拶を残せる静かな場所です。'},
    'Name': {zh:'昵称',fr:'Nom',ja:'お名前'},
    'Message': {zh:'留言内容',fr:'Message',ja:'メッセージ'},
    'MESSAGES': {zh:'留言',fr:'MESSAGES',ja:'メッセージ一覧'},
    'Messages are public after review. A salted network-address hash is used for spam limits.': {zh:'留言经审核后公开。为限制垃圾留言，系统会使用加盐后的网络地址摘要。',fr:'Les messages sont publics après vérification. Une empreinte salée de l’adresse réseau limite les envois indésirables.',ja:'メッセージは承認後に公開されます。スパム対策のため、ソルト付きネットワークアドレスのハッシュを使用しています。'},
    'Send message': {zh:'提交留言',fr:'Envoyer le message',ja:'送信する'},
    'Load more messages': {zh:'查看更多留言',fr:'Afficher plus de messages',ja:'さらに読み込む'},
    'Loading messages…': {zh:'正在加载留言……',fr:'Chargement des messages…',ja:'メッセージを読み込み中…'},
    'No messages yet.': {zh:'暂时还没有留言。',fr:'Aucun message pour le moment.',ja:'まだメッセージはありません。'},
    'Guestbook messages could not load. Please retry.': {zh:'留言加载失败，请重试。',fr:'Impossible de charger les messages. Réessayez.',ja:'メッセージを読み込めませんでした。もう一度お試しください。'},
    'Enter a name and a message.': {zh:'请输入昵称和留言内容。',fr:'Saisissez un nom et un message.',ja:'お名前とメッセージを入力してください。'},
    'Sending message…': {zh:'正在提交留言……',fr:'Envoi du message…',ja:'送信中…'},
    'Thank you. Your message was received and is awaiting review.': {zh:'谢谢你的留言！已收到，审核通过后会公开。',fr:'Merci ! Votre message a été reçu et sera publié après vérification.',ja:'ありがとうございます。メッセージを受け付けました。承認後に公開されます。'},
    'Could not confirm your submission. It may have been received; please wait before retrying.': {zh:'无法确认留言是否提交成功；可能已经收到，请稍后再试。',fr:'Impossible de confirmer l’envoi. Le message a peut-être été reçu ; attendez avant de réessayer.',ja:'送信を確認できませんでした。すでに届いている可能性があるため、少し待ってから再試行してください。'},
    'Name must contain 1 to 40 characters and no control characters.': {zh:'昵称需为 1 至 40 个字符，且不能包含控制字符。',fr:'Le nom doit contenir 1 à 40 caractères, sans caractères de contrôle.',ja:'お名前は1〜40文字以内で、制御文字を含めないでください。'},
    'Message must contain 1 to 500 characters.': {zh:'留言内容需为 1 至 500 个字符。',fr:'Le message doit contenir 1 à 500 caractères.',ja:'メッセージは1〜500文字以内で入力してください。'},
    'Guestbook submission is unavailable. Please try again later.': {zh:'暂时无法提交留言，请稍后重试。',fr:'L’envoi est momentanément indisponible. Réessayez plus tard.',ja:'現在メッセージを送信できません。しばらくしてからもう一度お試しください。'},
    'Too many guestbook submissions. Please try again in 10 minutes.': {zh:'留言提交过于频繁，请 10 分钟后再试。',fr:'Trop de messages envoyés. Réessayez dans 10 minutes.',ja:'送信回数が多すぎます。10分後にもう一度お試しください。'},
    'The guestbook review queue is full. Please try again later.': {zh:'待审核留言已满，请稍后再试。',fr:'La file de vérification est pleine. Réessayez plus tard.',ja:'承認待ちのメッセージがいっぱいです。しばらくしてからもう一度お試しください。'},
    'Review messages before publication. Guestbook backups are separate from photo backups and include private pending messages.': {zh:'留言须审核后才会公开。留言备份独立于照片备份，包含未公开的待审核留言。',fr:'Vérifiez les messages avant publication. Les sauvegardes du livre d’or sont séparées des photos et contiennent les messages en attente.',ja:'メッセージは承認後に公開されます。ゲストブックのバックアップは写真とは別で、非公開の承認待ちメッセージも含まれます。'},
    'Pending': {zh:'待审核',fr:'En attente',ja:'承認待ち'},
    'Refresh messages': {zh:'刷新留言',fr:'Actualiser les messages',ja:'メッセージを更新'},
    'No messages in this list.': {zh:'此列表暂无留言。',fr:'Aucun message dans cette liste.',ja:'この一覧にメッセージはありません。'},
    'Approve': {zh:'通过审核',fr:'Approuver',ja:'承認'},
    'Delete message': {zh:'删除留言',fr:'Supprimer le message',ja:'削除'},
    'Permanently delete this guestbook message?': {zh:'确定永久删除这条留言吗？',fr:'Supprimer définitivement ce message ?',ja:'このメッセージを完全に削除しますか？'},
    'Working…': {zh:'正在处理……',fr:'Traitement…',ja:'処理中…'},
    'Message approved.': {zh:'留言已通过审核并公开。',fr:'Le message est approuvé et publié.',ja:'メッセージを承認し公開しました。'},
    'Message deleted.': {zh:'留言已删除。',fr:'Le message a été supprimé.',ja:'メッセージを削除しました。'},
    'Could not confirm the action. Refresh the guestbook before retrying.': {zh:'无法确认操作结果，请先刷新留言列表再重试。',fr:'Impossible de confirmer l’action. Actualisez les messages avant de réessayer.',ja:'操作を確認できませんでした。一覧を更新してから再試行してください。'},
    'Database update required: run the guestbook migration before using this feature.': {zh:'需要先运行留言板数据库迁移，才能使用此功能。',fr:'Exécutez la migration du livre d’or avant d’utiliser cette fonction.',ja:'この機能を使う前に、ゲストブックのデータベースマイグレーションを実行してください。'},
    'Guestbook backup': {zh:'留言备份',fr:'Sauvegarde du livre d’or',ja:'ゲストブックのバックアップ'},
    'Download guestbook backup': {zh:'下载留言备份',fr:'Télécharger la sauvegarde du livre d’or',ja:'バックアップをダウンロード'},
    'Guestbook backup file': {zh:'留言备份文件',fr:'Fichier de sauvegarde du livre d’or',ja:'バックアップファイル'},
    'Restore missing messages': {zh:'恢复缺失留言',fr:'Restaurer les messages manquants',ja:'不足メッセージを復元'},
    'Backup ready: {count} messages. Existing messages stay unchanged; restored messages await review.': {zh:'备份已检查：{count} 条留言。现有留言不变，恢复的留言需重新审核。',fr:'Sauvegarde vérifiée : {count} messages. Les messages existants restent inchangés ; les messages restaurés attendent vérification.',ja:'バックアップ確認済み：{count} 件。既存のメッセージは変更されず、復元されたものは承認待ちになります。'},
    'Preparing guestbook backup…': {zh:'正在准备留言备份……',fr:'Préparation de la sauvegarde…',ja:'バックアップを準備中…'},
    'Guestbook changed during backup. Please retry.': {zh:'备份过程中留言发生变化，请重试。',fr:'Les messages ont changé pendant la sauvegarde. Réessayez.',ja:'バックアップ中にメッセージが変更されました。再試行してください。'},
    'Guestbook backup exceeds the 32 MiB browser limit.': {zh:'留言备份超过浏览器 32 MiB 限制，请使用数据库导出。',fr:'La sauvegarde dépasse la limite de 32 MiB du navigateur. Utilisez un export de base de données.',ja:'バックアップがブラウザ上限（32 MiB）を超えています。'},
    'Guestbook backup download requested. Check your downloads and keep it private.': {zh:'已请求下载留言备份。请检查下载文件并妥善保密。',fr:'Le téléchargement a été demandé. Vérifiez le fichier et gardez-le privé.',ja:'バックアップのダウンロードを開始しました。ダウンロード先を確認し、非公開で保管してください。'},
    'Guestbook backup failed. No backup was downloaded.': {zh:'留言备份失败，未下载任何备份。',fr:'Échec de la sauvegarde. Aucun fichier n’a été téléchargé.',ja:'バックアップに失敗しました。ファイルはダウンロードされていません。'},
    'Checking guestbook backup…': {zh:'正在检查留言备份……',fr:'Vérification de la sauvegarde…',ja:'バックアップを確認中…'},
    'Guestbook backup checked. No messages have been changed.': {zh:'留言备份已检查，尚未修改任何留言。',fr:'Sauvegarde vérifiée. Aucun message n’a été modifié.',ja:'バックアップを確認しました。メッセージは変更されていません。'},
    'This is not a guestbook backup from this project.': {zh:'这不是来自当前项目的留言备份。',fr:'Ce fichier n’est pas une sauvegarde du livre d’or de ce projet.',ja:'このプロジェクトのゲストブックバックアップではありません。'},
    'The guestbook backup contains an invalid or duplicate message.': {zh:'留言备份包含无效或重复的留言。',fr:'La sauvegarde contient un message invalide ou en double.',ja:'無効または重複したメッセージが含まれています。'},
    'Guestbook backup could not be read. No messages have been changed.': {zh:'无法读取留言备份，尚未修改任何留言。',fr:'Impossible de lire la sauvegarde. Aucun message n’a été modifié.',ja:'バックアップを読み込めませんでした。メッセージは変更されていません。'},
    'Restore missing guestbook messages as pending? Existing messages will not be changed.': {zh:'将缺失的留言恢复为待审核状态？现有留言不会改变。',fr:'Restaurer les messages manquants en attente de vérification ? Les messages existants resteront inchangés.',ja:'不足しているメッセージを承認待ちとして復元しますか？既存のメッセージは変更されません。'},
    'Restoring guestbook messages…': {zh:'正在恢复留言……',fr:'Restauration des messages…',ja:'メッセージを復元中…'},
    'Restored {restored} messages; skipped {skipped} existing messages. Restored messages await review.': {zh:'已恢复 {restored} 条，跳过 {skipped} 条现有留言。恢复的留言需重新审核。',fr:'{restored} messages restaurés ; {skipped} messages existants ignorés. Les messages restaurés attendent vérification.',ja:'{restored} 件を復元し、既存 {skipped} 件をスキップしました。復元されたメッセージは承認待ちになります。'},
    'Restore stopped after {restored} confirmed messages. Some changes may have succeeded; retry the same backup to skip existing messages.': {zh:'恢复中止，已确认恢复 {restored} 条。其他操作可能已成功；可重试同一备份，现有留言会被跳过。',fr:'Restauration interrompue après {restored} messages confirmés. Certaines opérations ont pu réussir ; réessayez la même sauvegarde pour ignorer les messages existants.',ja:'{restored} 件の確認後に復元が中断されました。同じバックアップで再試行すると既存のものはスキップされます。'},
    'Administration': {zh:'照片管理',fr:'Administration',ja:'写真管理'},
    'You are offline. Reconnect before saving changes.': {zh:'当前离线，请恢复网络后再保存修改。',fr:'Vous êtes hors ligne. Reconnectez-vous avant d’enregistrer les modifications.',ja:'オフラインです。変更を保存する前にネットワークへ再接続してください。'},
    'Copy WeChat ID': {zh:'复制微信号',fr:'Copier l’identifiant WeChat',ja:'WeChat ID をコピー'},
    'Copy Rednote ID': {zh:'复制小红书号',fr:'Copier l’identifiant Rednote',ja:'Rednote ID をコピー'},
    'Account copied': {zh:'账号已复制',fr:'Identifiant copié',ja:'IDをコピーしました'},
    'Copy unavailable. Please copy the account manually.': {zh:'无法自动复制，请手动复制账号。',fr:'Copie indisponible. Copiez l’identifiant manuellement.',ja:'自動コピーできません。手動でコピーしてください。'},
    'Copy photograph link': {zh:'复制照片链接',fr:'Copier le lien de la photo',ja:'写真のリンクをコピー'},
    'Link copied': {zh:'链接已复制',fr:'Lien copié',ja:'リンクをコピーしました'},
    'Copy unavailable. Please copy the link from the address bar.': {zh:'无法自动复制，请从地址栏复制链接。',fr:'Copie indisponible. Copiez le lien depuis la barre d’adresse.',ja:'自動コピーできません。アドレスバーからコピーしてください。'},
    'Photograph not found': {zh:'未找到该照片',fr:'Photographie introuvable',ja:'写真が見つかりません'},
    'All Images & Original Text Reserved': {zh:'所有图片与原创文字版权所有',fr:'Toutes images et textes originaux réservés',ja:'すべての写真・文章の著作権を留保'},
    'COPYRIGHT & USAGE': {zh:'版权与使用说明',fr:'DROITS D’AUTEUR & USAGE',ja:'著作権とご利用について'},
    'All Images & Original Text': {zh:'版权声明',fr:'Images et textes originaux',ja:'著作権について'},
    'All photographs, captions, and original text on this website are the intellectual property of Jiaqi LI, unless explicitly credited otherwise (such as the Apollo 11 NASA archival photograph).': {zh:'除特别注明来源的内容（如阿波罗 11 号 NASA 档案照片）外，本网站所有摄影作品、标题及原创文字的版权均归 Jiaqi LI 所有。',fr:'Toutes les photographies, légendes et textes originaux de ce site sont la propriété intellectuelle de Jiaqi LI, sauf mention contraire explicite (telle que la photographie d’archive NASA d’Apollo 11).',ja:'明示的に出典を記載した作品（アポロ11号のNASAアーカイブ写真など）を除き、本サイトに掲載されているすべての写真・キャプション・文章の著作権は Jiaqi LI に帰属します。'},
    'Images are presented for personal viewing only. Any reproduction, redistribution, commercial use, resale, or use for AI model training without prior written consent is prohibited.': {zh:'本站影像仅供个人欣赏与浏览。未经事先书面许可，禁止任何形式的复制、转载、商业使用、转售或用于 AI 模型训练。',fr:'Les images sont présentées uniquement à des fins de consultation personnelle. Toute reproduction, redistribution, utilisation commerciale, revente ou utilisation pour l’entraînement de modèles d’IA sans accord écrit préalable est interdite.',ja:'掲載画像は個人での鑑賞のみを目的としています。事前の書面による許可なく、複製・再配布・商用利用・転売・AIモデルの学習への利用を禁じます。'},
    'For print inquiries, licensing, exhibitions, or editorial use, please contact': {zh:'如需收藏级版画、图像授权、展览或出版合作，请联系',fr:'Pour toute demande de tirage, licence, exposition ou usage éditorial, veuillez contacter',ja:'プリントのご購入、ライセンス、展示、掲載のご相談は以下までご連絡ください：'},
    'For print inquiries, licensing, exhibitions, or editorial use, please reach out via': {zh:'如需收藏级版画、图像授权、展览或出版合作，请通过',fr:'Pour toute demande de tirage, licence, exposition ou usage éditorial, utilisez',ja:'プリント・ライセンス・展示・掲載のご相談はこちらから：'},
    'Close copyright notice': {zh:'关闭版权声明',fr:'Fermer la mention de droits d’auteur',ja:'著作権表示を閉じる'},
    'For collaborations, prints, licensing, or simply to say hello — leave your contact details below and I will get back to you.': {zh:'无论是合作、版画收藏、图像授权，还是简单打个招呼——请留下你的联系方式与内容，我会尽快通过邮件回复你。',fr:'Pour une collaboration, un tirage, une licence ou simplement dire bonjour — laissez vos coordonnées ci-dessous et je vous répondrai.',ja:'コラボ、プリント、ライセンス、またはちょっとしたご挨拶まで——下記フォームからご連絡いただければ、メールにて折り返しお返事いたします。'},
    'Leave a public note in the guestbook, or send a private inquiry for prints, collaborations, and licensing.': {zh:'可以在留言墙留下公开寄语，或切换为私信联系版画收藏、合作与图像授权。',fr:'Laissez un mot public dans le livre d’or, ou envoyez un message privé pour les tirages, collaborations et licences.',ja:'公開ゲストブックにメッセージを残すか、プリント・コラボ・ライセンスについて非公開でお問い合わせいただけます。'},
    'Private inquiry': {zh:'私信联系',fr:'Message privé',ja:'非公開のお問い合わせ'},
    'Public guestbook': {zh:'公开留言',fr:'Livre d’or public',ja:'公開ゲストブック'},
    'GUESTBOOK MESSAGES': {zh:'公开留言墙',fr:'MESSAGES DU LIVRE D’OR',ja:'公開メッセージ'},
    'Name (optional)': {zh:'称呼（选填）',fr:'Nom (facultatif)',ja:'お名前（任意）'},
    'Anonymous': {zh:'匿名',fr:'Anonyme',ja:'匿名'},
    'Enter a message.': {zh:'请填写留言内容。',fr:'Veuillez saisir un message.',ja:'メッセージを入力してください。'},
    'Subject (optional)': {zh:'主题（选填）',fr:'Objet (facultatif)',ja:'件名（任意）'},
    'Print inquiry, collaboration, licensing…': {zh:'版画收藏、合作、授权咨询…',fr:'Tirage, collaboration, licence…',ja:'プリント、コラボ、ライセンスなど…'},
    'Sent privately to the photographer. A salted network-address hash is used for spam limits.': {zh:'内容仅私密发送给摄影师本人，不会公开展示。为防垃圾提交，系统会使用加盐网络地址哈希限流。',fr:'Envoyé en privé au photographe. Un hachage salé de l’adresse réseau est utilisé contre le spam.',ja:'内容は写真家にのみ非公開で送信されます。スパム対策のため、ソルト付きネットワークアドレスハッシュを使用しています。'},
    'Send inquiry': {zh:'发送私信',fr:'Envoyer le message',ja:'送信する'},
    'Sending inquiry…': {zh:'正在发送…',fr:'Envoi en cours…',ja:'送信中…'},
    'Message received. Thank you — I will reply to your email soon.': {zh:'已收到你的消息，谢谢！我会尽快通过邮件回复。',fr:'Message bien reçu. Merci — je vous répondrai bientôt par e-mail.',ja:'メッセージを受け取りました。ありがとうございます。追ってメールにてお返事いたします。'},
    'Unable to send your message right now. Please try again later.': {zh:'暂时无法发送消息，请稍后再试。',fr:'Impossible d’envoyer le message pour le moment. Réessayez plus tard.',ja:'現在メッセージを送信できません。しばらくしてからもう一度お試しください。'},
    'Name must contain 1 to 60 characters and no control characters.': {zh:'称呼需为 1 至 60 个字符，且不能包含控制字符。',fr:'Le nom doit contenir entre 1 et 60 caractères sans caractères de contrôle.',ja:'お名前は1〜60文字で入力してください（制御文字不可）。'},
    'Please enter a valid email address.': {zh:'请输入有效的电子邮箱地址。',fr:'Veuillez saisir une adresse e-mail valide.',ja:'有効なメールアドレスを入力してください。'},
    'Subject must be 100 characters or fewer.': {zh:'主题不能超过 100 个字符。',fr:'L’objet ne doit pas dépasser 100 caractères.',ja:'件名は100文字以内で入力してください。'},
    'Message must contain 1 to 1500 characters.': {zh:'消息内容需为 1 至 1500 个字符。',fr:'Le message doit contenir entre 1 et 1500 caractères.',ja:'メッセージは1〜1500文字で入力してください。'},
    'Contact form is temporarily unavailable. Please try again later.': {zh:'联系表单暂不可用，请稍后再试。',fr:'Le formulaire de contact est temporairement indisponible. Réessayez plus tard.',ja:'お問い合わせフォームは現在ご利用いただけません。しばらくしてからお試しください。'},
    'Too many messages sent. Please try again in 10 minutes.': {zh:'发送过于频繁，请 10 分钟后再试。',fr:'Trop de messages envoyés. Veuillez réessayer dans 10 minutes.',ja:'送信回数が多すぎます。10分後にもう一度お試しください。'},
    'Inbox is temporarily full. Please try again later.': {zh:'收件箱暂时已满，请稍后再试。',fr:'La boîte de réception est temporairement pleine. Réessayez plus tard.',ja:'受信箱が一時的にいっぱいです。しばらくしてからお試しください。'},
    'Database update required: run the contact inquiries migration before using this feature.': {zh:'需要更新数据库：请先在 Supabase SQL Editor 运行私信联系表单迁移脚本。',fr:'Mise à jour de la base requise : exécutez la migration des messages de contact.',ja:'データベース更新が必要です：先に問い合わせ用マイグレーションを実行してください。'},
    'Private inquiries': {zh:'私信收件箱',fr:'Messages privés',ja:'受信メッセージ（非公開）'},
    'Messages sent through the About contact form are private and visible only to the administrator.': {zh:'通过 About 页联系表单发送的消息仅管理员可见，不会公开展示。',fr:'Les messages envoyés via le formulaire de contact sont privés et visibles uniquement par l’administrateur.',ja:'Aboutページのお問い合わせフォームから届いたメッセージは管理者のみ閲覧できます。'},
    'Unread': {zh:'未读',fr:'Non lus',ja:'未読'},
    'All inquiries': {zh:'全部私信',fr:'Tous les messages',ja:'すべて'},
    'Refresh inquiries': {zh:'刷新私信',fr:'Actualiser',ja:'更新'},
    'Loading inquiries…': {zh:'正在加载私信…',fr:'Chargement des messages…',ja:'読み込み中…'},
    'No unread inquiries.': {zh:'暂无未读私信。',fr:'Aucun message non lu.',ja:'未読のメッセージはありません。'},
    'No inquiries yet.': {zh:'暂无私信。',fr:'Aucun message pour le moment.',ja:'メッセージはまだありません。'},
    'Load older inquiries': {zh:'加载更早的私信',fr:'Charger plus anciens',ja:'さらに読み込む'},
    'Mark read': {zh:'标为已读',fr:'Marquer comme lu',ja:'既読にする'},
    'Mark unread': {zh:'标为未读',fr:'Marquer comme non lu',ja:'未読にする'},
    'Delete inquiry': {zh:'删除私信',fr:'Supprimer',ja:'削除'},
    'Permanently delete this inquiry?': {zh:'确定要永久删除这条私信吗？',fr:'Supprimer définitivement ce message ?',ja:'このメッセージを完全に削除しますか？'},
    'Inquiry deleted.': {zh:'私信已删除。',fr:'Message supprimé.',ja:'メッセージを削除しました。'},
    'Marked as read.': {zh:'已标记为已读。',fr:'Marqué comme lu.',ja:'既読にしました。'},
    'Marked as unread.': {zh:'已标记为未读。',fr:'Marqué comme non lu.',ja:'未読にしました。'},
    'View photograph': {zh:'查看照片',fr:'Voir la photographie',ja:'写真を見る'},
    'Country not specified': {zh:'未注明国家',fr:'Pays non renseigné',ja:'国・地域未設定'},
    'Collection view': {zh:'作品展示方式',fr:'Affichage de la collection',ja:'表示切替'},
    'Default order': {zh:'默认顺序',fr:'Ordre par défaut',ja:'標準順'},
    'By month': {zh:'按拍摄月份',fr:'Par mois',ja:'撮影月順'},
    'By location': {zh:'按拍摄地点',fr:'Par lieu',ja:'撮影地順'},
    'Date order': {zh:'时间顺序',fr:'Ordre des dates',ja:'並び順'},
    'Newest first': {zh:'最新在前',fr:'Plus récentes',ja:'新しい順'},
    'Oldest first': {zh:'最早在前',fr:'Plus anciennes',ja:'古い順'},
    'Date not specified': {zh:'未注明日期',fr:'Date non renseignée',ja:'日付未設定'},
    'Image unavailable': {zh:'图片暂不可用',fr:'Image indisponible',ja:'画像を読み込めません'},
    'Adjust photograph': {zh:'调整照片',fr:'Retoucher la photographie',ja:'写真を調整'},
    'Adjustments always start from the preserved original. Save publishes the new image immediately when this photograph is published.': {zh:'每次调整都从保留的原图开始。如果照片已发布，保存后新版本会立即显示。',fr:'Les réglages repartent toujours de l’original préservé. Pour une photographie publiée, l’enregistrement affiche immédiatement la nouvelle version.',ja:'調整は常に保存済みのオリジナルから行われます。公開中の写真は保存するとすぐに反映されます。'},
    'Photograph adjustment preview': {zh:'照片调整预览',fr:'Aperçu des réglages photographiques',ja:'写真調整プレビュー'},
    'Loading original photograph…': {zh:'正在加载原图……',fr:'Chargement de l’original…',ja:'オリジナル画像を読み込み中…'},
    'Preview ready. Changes are not saved until you choose Save image adjustment.': {zh:'预览已就绪。点击“保存图片调整”后才会保存更改。',fr:'Aperçu prêt. Les modifications ne sont enregistrées qu’après avoir choisi « Enregistrer les réglages ».',ja:'プレビュー準備完了。「画像調整を保存」を押すまで変更は保存されません。'},
    'Brightness': {zh:'亮度',fr:'Luminosité',ja:'明るさ'},
    'Contrast': {zh:'对比度',fr:'Contraste',ja:'コントラスト'},
    'Highlights': {zh:'高光',fr:'Hautes lumières',ja:'ハイライト'},
    'Shadows': {zh:'阴影',fr:'Ombres',ja:'シャドウ'},
    'Black and white': {zh:'黑白强度',fr:'Intensité du noir et blanc',ja:'モノクロ強度'},
    'Crop left': {zh:'裁剪左侧',fr:'Recadrer à gauche',ja:'左をトリミング'},
    'Crop top': {zh:'裁剪顶部',fr:'Recadrer en haut',ja:'上をトリミング'},
    'Crop right': {zh:'裁剪右侧',fr:'Recadrer à droite',ja:'右をトリミング'},
    'Crop bottom': {zh:'裁剪底部',fr:'Recadrer en bas',ja:'下をトリミング'},
    'Rotation': {zh:'旋转',fr:'Rotation',ja:'回転'},
    'Flip horizontally': {zh:'水平翻转',fr:'Retourner horizontalement',ja:'左右反転'},
    'Flip vertically': {zh:'垂直翻转',fr:'Retourner verticalement',ja:'上下反転'},
    'Save image adjustment': {zh:'保存图片调整',fr:'Enregistrer les réglages',ja:'画像調整を保存'},
    'Saving image adjustment…': {zh:'正在保存图片调整……',fr:'Enregistrement des réglages…',ja:'画像調整を保存中…'},
    'Apply last saved adjustment': {zh:'套用上次保存的调整',fr:'Appliquer les derniers réglages enregistrés',ja:'前回保存した調整を適用'},
    'Last adjustment applied to the preview. Save to keep these changes.': {zh:'已将上次调整应用到预览，保存后才会生效。',fr:'Les derniers réglages sont appliqués à l’aperçu. Enregistrez pour conserver ces modifications.',ja:'前回の調整をプレビューに適用しました。保存すると反映されます。'},
    'No last saved adjustment is available.': {zh:'没有可套用的已保存调整。',fr:'Aucun réglage enregistré n’est disponible.',ja:'適用できる保存済み調整がありません。'},
    'Restore original': {zh:'恢复原图',fr:'Restaurer l’original',ja:'オリジナルに戻す'},
    'Cloud original is preserved. The existing upload may already be smaller than your camera original.': {zh:'云端原图会保留；现有上传文件可能已经小于相机原始文件。',fr:'L’original dans le cloud est conservé. Le fichier envoyé peut déjà être plus petit que l’original de l’appareil.',ja:'クラウド上のオリジナルは保持されます。既存のアップロードはカメラ元データより小さい場合があります。'},
    'The original bundled file remains unchanged in the website deployment.': {zh:'网站部署中的原始照片文件不会被修改。',fr:'Le fichier original fourni avec le site reste inchangé.',ja:'サイトに同梱されているオリジナルファイルは変更されません。'},
    'The original image could not be loaded. Refresh and retry before saving.': {zh:'无法加载原图。请刷新后重试，再保存调整。',fr:'Impossible de charger l’original. Actualisez et réessayez avant d’enregistrer.',ja:'オリジナル画像を読み込めませんでした。更新してから再試行してください。'},
    'This browser does not support image editing.': {zh:'此浏览器不支持图片编辑。',fr:'Ce navigateur ne prend pas en charge la retouche d’image.',ja:'このブラウザは画像編集に対応していません。'},
    'Original photograph restored. Adjustments are reset.': {zh:'已恢复原图，并重置所有调整。',fr:'L’original est restauré et les réglages sont réinitialisés.',ja:'オリジナルを復元し、調整をリセットしました。'},
    'Image adjustment saved. The original is preserved.': {zh:'图片调整已保存，原图仍保留。',fr:'Les réglages sont enregistrés. L’original est conservé.',ja:'画像調整を保存しました。オリジナルは保持されます。'},
    'Original photograph restored. The bundled or uploaded original was not changed.': {zh:'已恢复原图；项目内或上传的原始文件均未被修改。',fr:'L’original est restauré. Le fichier fourni ou envoyé n’a pas été modifié.',ja:'オリジナルを復元しました。元ファイルは変更されていません。'},
    'Restore the original photograph? The saved edited copy will be removed.': {zh:'要恢复原图吗？已保存的编辑副本将被删除。',fr:'Restaurer la photographie originale ? La copie retouchée sera supprimée.',ja:'オリジナル写真に戻しますか？保存済みの編集コピーは削除されます。'},
    'Discard unsaved image adjustments? Save them separately first.': {zh:'要放弃尚未保存的图片调整吗？如需保留，请先单独保存图片调整。',fr:'Abandonner les réglages non enregistrés ? Enregistrez-les séparément pour les conserver.',ja:'未保存の画像調整を破棄しますか？残す場合は先に保存してください。'},
    'The original image is not ready. Wait for the preview and retry.': {zh:'原图尚未就绪。请等待预览加载后重试。',fr:'L’original n’est pas prêt. Attendez l’aperçu, puis réessayez.',ja:'オリジナル画像の準備ができていません。プレビュー読み込み後に再試行してください。'},
    'Some images are unavailable. Other photographs are still accessible.': {zh:'部分图片暂不可用，其余作品仍可浏览。',fr:'Certaines images sont indisponibles. Les autres photographies restent accessibles.',ja:'一部の画像は表示できませんが、他の作品はご覧いただけます。'},
    'This photograph changed in another session. Refresh the list before saving.': {zh:'这张照片已在其他窗口中修改。请先复制保留当前输入，再刷新列表后重新编辑。',fr:'Cette photographie a été modifiée dans une autre session. Conservez votre saisie, puis actualisez la liste avant de modifier à nouveau.',ja:'この写真は別のセッションで変更されました。一覧を更新してから保存してください。'},
    'Reload the website before saving. This editor is out of date.': {zh:'当前编辑器版本已过期。请先保留输入内容，再重新加载网站后编辑。',fr:'Cet éditeur est obsolète. Conservez votre saisie, puis rechargez le site avant de modifier à nouveau.',ja:'エディタのバージョンが古くなっています。ページを再読み込みしてから保存してください。'},
    'Database update required: run database/migrations/supabase-edit-conflicts.sql in the Supabase SQL Editor, then refresh the list. Nothing has been saved.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-edit-conflicts.sql，然后刷新列表。本次未保存任何修改。',fr:'Mise à jour requise : exécutez database/migrations/supabase-edit-conflicts.sql dans Supabase SQL Editor, puis actualisez la liste. Aucune modification enregistrée.',ja:'データベース更新が必要です。Supabase SQL Editor で database/migrations/supabase-edit-conflicts.sql を実行し、一覧を更新してください。変更は保存されていません。'},
    'Retry': {zh:'重试',fr:'Réessayer',ja:'再試行'},
    'Back to top': {zh:'回到顶部',fr:'Haut de page',ja:'トップへ戻る'},
    'Wordmark PNG': {zh:'保存横版 PNG',fr:'PNG horizontal',ja:'横型 PNG を保存'},
    'QR PNG': {zh:'保存二维码 PNG',fr:'PNG QR',ja:'QR PNG を保存'},
    'Share / QR': {zh:'分享 / 二维码',fr:'Partager / QR',ja:'共有 / QR'},
    'SHARE · LIJIAQI.ART': {zh:'分享 · LIJIAQI.ART',fr:'PARTAGER · LIJIAQI.ART',ja:'共有 · LIJIAQI.ART'},
    'Stickers & QR': {zh:'贴纸与二维码',fr:'Autocollants & QR',ja:'ステッカー＆QR'},
    'Scan to open lijiaqi.art': {zh:'扫码打开 lijiaqi.art',fr:'Scannez pour ouvrir lijiaqi.art',ja:'スキャンして lijiaqi.art を開く'},
    'Close sticker card': {zh:'关闭贴纸名片',fr:'Fermer la carte',ja:'ステッカーカードを閉じる'},
    'Processing photograph...': {zh:'正在处理照片……',fr:'Traitement de la photographie…',ja:'写真を処理中…'},
    'Uploading photograph...': {zh:'正在上传照片……',fr:'Envoi de la photographie…',ja:'写真をアップロード中…'},
    'Saving private draft...': {zh:'正在保存私有草稿……',fr:'Enregistrement du brouillon privé…',ja:'非公開下書きを保存中…'},
    'Generating previews...': {zh:'正在生成预览图……',fr:'Création des aperçus…',ja:'プレビューを生成中…'},
    'Loading published photographs...': {zh:'正在加载已发布照片……',fr:'Chargement des photographies publiées…',ja:'公開中の写真を読み込み中…'},
    'Opening the photo journal…': {zh:'正在打开摄影集……',fr:'Ouverture du journal photo…',ja:'フォトジャーナルを開いています…'},
    'If the page does not load, check your connection and reload.': {zh:'如果页面无法加载，请检查网络后重新加载。',fr:'Si la page ne se charge pas, vérifiez votre connexion et rechargez-la.',ja:'ページが読み込めない場合は、接続を確認して再読み込みしてください。'},
    'Cloud photographs could not refresh. Please retry.': {zh:'照片刷新失败，请重试。',fr:'Impossible d’actualiser les photographies. Veuillez réessayer.',ja:'写真を更新できませんでした。もう一度お試しください。'},
    'Change language': {zh:'切换语言',fr:'Changer de langue',ja:'言語を変更'},
    'Main navigation': {zh:'主导航',fr:'Navigation principale',ja:'メインナビゲーション'},
    'Home': {zh:'首页',fr:'Accueil',ja:'ホーム'},
    'Works': {zh:'作品',fr:'Galerie',ja:'作品'},
    'About': {zh:'关于',fr:'À propos',ja:'概要'},
    'Map': {zh:'地图',fr:'Carte',ja:'マップ'},
    'Map · Jiaqi LI': {zh:'地图 · Jiaqi LI',fr:'Carte · Jiaqi LI',ja:'マップ · Jiaqi LI'},
    'Map.': {zh:'地图。',fr:'Carte.',ja:'マップ。'},
    'Switch to light theme': {zh:'切换到浅色主题',fr:'Passer au thème clair',ja:'ライトテーマに切替'},
    'Switch to dark theme': {zh:'切换到深色主题',fr:'Passer au thème sombre',ja:'ダークテーマに切替'},
    'Dark theme': {zh:'深色主题',fr:'Thème sombre',ja:'ダークテーマ'},
    'Weather effect': {zh:'天气效果',fr:'Effet météo',ja:'天気エフェクト'},
    'Hide weather effect': {zh:'关闭天气效果',fr:'Masquer l’effet météo',ja:'天気エフェクトを非表示'},
    'Show weather effect': {zh:'开启天气效果',fr:'Afficher l’effet météo',ja:'天気エフェクトを表示'},
    'Site views': {zh:'网站浏览量',fr:'Visites du site',ja:'サイト閲覧数'},
    'Total views': {zh:'总浏览量',fr:'Total',ja:'累計閲覧数'},
    'Last 30 days': {zh:'近 30 天',fr:'30 derniers jours',ja:'過去30日間'},
    'Last 7 days': {zh:'近 7 天',fr:'7 derniers jours',ja:'過去7日間'},
    'Last 24 hours': {zh:'近 24 小时',fr:'24 dernières heures',ja:'過去24時間'},
    'Counting since': {zh:'统计起始于',fr:'Comptage depuis le',ja:'計測開始日'},
    'Counts begin after the analytics SQL migration is installed.': {zh:'在 Supabase 执行统计 SQL 迁移后开始累计。',fr:'Le comptage commence après l’exécution de la migration SQL.',ja:'Supabase で統計用 SQL マイグレーションを実行すると計測が始まります。'},
    'Admin sessions are excluded.': {zh:'管理员访问不计入统计。',fr:'Les sessions administrateur sont exclues.',ja:'管理者のアクセスは集計対象外です。'},
    'Run database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable view counts.': {zh:'请在 Supabase SQL Editor 中运行 database/migrations/supabase-analytics.sql 以启用浏览量统计。',fr:'Exécutez database/migrations/supabase-analytics.sql dans Supabase SQL Editor pour activer les statistiques.',ja:'閲覧数を有効にするには、Supabase SQL Editor で database/migrations/supabase-analytics.sql を実行してください。'},
    'Run the updated database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable the views chart.': {zh:'请在 Supabase SQL Editor 中重新运行更新后的 database/migrations/supabase-analytics.sql 以启用趋势折线图。',fr:'Exécutez la version mise à jour de database/migrations/supabase-analytics.sql dans Supabase SQL Editor pour activer le graphique.',ja:'推移グラフを有効にするには、更新版 database/migrations/supabase-analytics.sql を実行してください。'},
    'Could not load site views.': {zh:'暂时无法加载网站浏览量。',fr:'Impossible de charger les visites du site.',ja:'サイト閲覧数を読み込めませんでした。'},
    'Could not load chart data.': {zh:'暂时无法加载趋势图数据。',fr:'Impossible de charger les données du graphique.',ja:'グラフデータを読み込めませんでした。'},
    'Chart granularity': {zh:'统计维度',fr:'Granularité du graphique',ja:'集計単位'},
    'Views trend': {zh:'访问趋势',fr:'Tendance des visites',ja:'閲覧数の推移'},
    'Hour': {zh:'小时',fr:'Heure',ja:'時間'},
    'Day': {zh:'日',fr:'Jour',ja:'日'},
    'Month': {zh:'月',fr:'Mois',ja:'月'},
    'Year': {zh:'年',fr:'Année',ja:'年'},
    'Period total': {zh:'区间合计',fr:'Total de la période',ja:'期間合計'},
    'Peak': {zh:'峰值',fr:'Pic',ja:'ピーク'},
    'views': {zh:'次访问',fr:'visites',ja:'回閲覧'},
    'Sent': {zh:'已发送',fr:'Envoyé',ja:'送信済み'},
    'Please fill out this field.': {zh:'请填写此字段。',fr:'Veuillez remplir ce champ.',ja:'この項目を入力してください。'},
    'Refresh': {zh:'刷新',fr:'Actualiser',ja:'更新'},
    'Loading...': {zh:'加载中...',fr:'Chargement...',ja:'読み込み中…'},
    'About Jiaqi LI': {zh:'关于 Jiaqi LI',fr:'À propos de Jiaqi LI',ja:'Jiaqi LI について'},
    'Home · Photo Journal': {zh:'首页 · 摄影日记',fr:'Accueil · Journal photo',ja:'ホーム · フォトジャーナル'},
    'Jiaqi LI · Photo Journal': {zh:'Jiaqi LI · 摄影日记',fr:'Jiaqi LI · Journal photo',ja:'Jiaqi LI · フォトジャーナル'},
    'Works · Jiaqi LI': {zh:'作品 · Jiaqi LI',fr:'Galerie · Jiaqi LI',ja:'作品 · Jiaqi LI'},
    'About · Jiaqi LI': {zh:'关于 · Jiaqi LI',fr:'À propos · Jiaqi LI',ja:'概要 · Jiaqi LI'},
    'Manage photographs · Jiaqi LI': {zh:'管理照片 · Jiaqi LI',fr:'Gérer les photos · Jiaqi LI',ja:'写真管理 · Jiaqi LI'},
    'PRIVATE WORKSPACE': {zh:'私人管理空间',fr:'ESPACE PRIVÉ',ja:'管理ワークスペース'},
    'Manage photographs': {zh:'管理照片',fr:'Gérer les photos',ja:'写真を管理'},
    'Administrator sign in': {zh:'管理员登录',fr:'Connexion administrateur',ja:'管理者ログイン'},
    'Sign in': {zh:'登录',fr:'Se connecter',ja:'ログイン'},
    'Sign out': {zh:'退出登录',fr:'Se déconnecter',ja:'ログアウト'},
    'Refresh list': {zh:'刷新列表',fr:'Actualiser la liste',ja:'一覧を更新'},
    'Import missing bundled metadata': {zh:'导入缺少的照片信息',fr:'Importer les métadonnées manquantes',ja:'不足メタデータをインポート'},
    'Export photo metadata (JSON)': {zh:'导出照片信息（JSON）',fr:'Exporter les métadonnées (JSON)',ja:'メタデータを書き出し (JSON)'},
    'Optimize existing images': {zh:'优化现有图片',fr:'Optimiser les images existantes',ja:'既存画像を最適化'},
    'Apply watermarks to cloud previews': {zh:'为云端展示图添加水印',fr:'Appliquer le filigrane aux aperçus cloud',ja:'クラウド表示画像に透かしを適用'},
    'No cloud photographs to watermark.': {zh:'没有需要添加水印的云端照片。',fr:'Aucune photo cloud à filigraner.',ja:'透かしを適用するクラウド写真がありません。'},
    'Regenerate public previews with watermarks without changing originals?': {zh:'重新生成带水印的公开展示图？原图不会改变。',fr:'Régénérer les aperçus publics avec filigrane sans modifier les originaux ?',ja:'オリジナルを変更せずに透かし入り公開プレビューを再生成しますか？'},
    'Applying watermarks': {zh:'正在添加水印',fr:'Application du filigrane',ja:'透かしを適用中'},
    'Watermarks applied': {zh:'已添加水印',fr:'Filigrane appliqué',ja:'透かし適用完了'},
    'Version history': {zh:'版本更新记录',fr:'Historique des versions',ja:'更新履歴'},
    'Semantic versioning (MAJOR.MINOR.PATCH): Minor (+0.1.0) for new features, Patch (+0.0.1) for fixes and refinements.': {zh:'语义化版本号（主版本.次版本.修订号）：新功能升级次版本（+0.1.0），修复与优化升级修订号（+0.0.1）。',fr:'Versionnage sémantique (MAJEUR.MINEUR.CORRECTIF) : mineur (+0.1.0) pour une nouveauté, correctif (+0.0.1) pour un ajustement ou une correction.',ja:'セマンティックバージョニング (MAJOR.MINOR.PATCH)：新機能でマイナー (+0.1.0)、修正・改善でパッチ (+0.0.1) を更新します。'},
    'Latest / Origin': {zh:'最新 / 起点',fr:'Dernier / Origine',ja:'最新 / 起点'},
    'Minor': {zh:'新功能',fr:'Nouveauté',ja:'機能'},
    'Patch': {zh:'修订',fr:'Correctif',ja:'修正'},
    'All lines': {zh:'全部线路',fr:'Toutes les lignes',ja:'全路線'},
    'Main line only': {zh:'仅主线功能',fr:'Ligne principale',ja:'本線のみ'},
    'Search version or feature…': {zh:'搜索版本或功能……',fr:'Rechercher une version ou fonction…',ja:'バージョンや機能を検索…'},
    'No matching stations found.': {zh:'没有找到匹配的版本站点。',fr:'Aucune station correspondante.',ja:'該当するバージョンが見つかりません。'},
    'No additional notes for this release.': {zh:'该版本无附加说明。',fr:'Aucune note supplémentaire pour cette version.',ja:'このリリースに追加メモはありません。'},
    'Generate lightweight image copies without changing originals?': {zh:'生成轻量图片副本？原图不会改变。',fr:'Générer des copies allégées sans modifier les originaux ?',ja:'オリジナルを変更せずに軽量プレビューを生成しますか？'},
    'All cloud images are already optimized.': {zh:'所有云端图片均已优化。',fr:'Toutes les images cloud sont déjà optimisées.',ja:'すべてのクラウド画像は最適化済みです。'},
    'Optimizing images': {zh:'正在优化图片',fr:'Optimisation des images',ja:'画像を最適化中'},
    'Images optimized': {zh:'已优化图片',fr:'Images optimisées',ja:'画像最適化完了'},
    'Retry failed images': {zh:'请重试这些未完成的图片',fr:'Réessayez pour ces images',ja:'未完了の画像を再試行してください'},
    'Preview generation failed. Use Optimize existing images to retry.': {zh:'轻量副本生成失败，可点击“优化现有图片”重试。',fr:'Échec de la génération des copies. Réessayez avec « Optimiser les images existantes ».',ja:'プレビュー生成に失敗しました。「既存画像を最適化」から再試行できます。'},
    'Database update required: run database/migrations/supabase-image-variants.sql in the Supabase SQL Editor, then retry. No images have been changed.': {zh:'需要更新数据库：请在 Supabase SQL Editor 中执行 database/migrations/supabase-image-variants.sql 后重试。尚未更改任何图片。',fr:'Mise à jour nécessaire : exécutez database/migrations/supabase-image-variants.sql dans Supabase SQL Editor, puis réessayez. Aucune image n’a été modifiée.',ja:'データベース更新が必要です。database/migrations/supabase-image-variants.sql を実行してから再試行してください。画像は変更されていません。'},
    'Edit photograph': {zh:'编辑照片',fr:'Modifier la photo',ja:'写真を編集'},
    'Upload a new photograph': {zh:'上传新照片',fr:'Ajouter une photo',ja:'新しい写真をアップロード'},
    'Photographs': {zh:'张照片',fr:'photos',ja:'枚の写真'},
    'Title': {zh:'标题',fr:'Titre',ja:'タイトル'},
    'English title capitalization is corrected when you leave this field.': {zh:'离开此输入框时，会自动规范英文标题的大小写。',fr:'La casse des titres anglais est corrigée lorsque vous quittez ce champ.',ja:'フォーカスを外すと英語タイトルの大文字・小文字が自動整形されます。'},
    'Category': {zh:'分类',fr:'Catégorie',ja:'カテゴリー'},
    'Tags (comma separated)': {zh:'标签（用逗号分隔）',fr:'Tags (séparés par des virgules)',ja:'タグ（カンマ区切り）'},
    'Find existing tags': {zh:'搜索已有标签',fr:'Rechercher les tags existants',ja:'既存のタグを検索'},
    'Choose up to 12 tags, with 480 characters total.': {zh:'最多选择 12 个标签，总长度不超过 480 个字符。',fr:'Choisissez au maximum 12 tags, pour un total de 480 caractères.',ja:'タグは最大12個、合計480文字まで選択できます。'},
    'Database update required: run database/migrations/supabase-upload-tags.sql in the Supabase SQL Editor, then retry.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-upload-tags.sql 后重试。',fr:'Mise à jour requise : exécutez database/migrations/supabase-upload-tags.sql dans Supabase SQL Editor, puis réessayez.',ja:'データベース更新が必要です。database/migrations/supabase-upload-tags.sql を実行してから再試行してください。'},
    'Location': {zh:'地点',fr:'Lieu',ja:'撮影地'},
    'Place name': {zh:'地点名称',fr:'Nom du lieu',ja:'地名'},
    'Country or region': {zh:'国家或地区',fr:'Pays ou région',ja:'国・地域'},
    'Location confirmed. Select a country or region for reliable map grouping.': {zh:'地点已确认。请选择国家或地区，以便地图正确分组。',fr:'Lieu confirmé. Sélectionnez un pays ou une région pour le classement sur la carte.',ja:'撮影地が確定しました。マップで正しく分類するため国・地域を選択してください。'},
    'Choose a valid country or region.': {zh:'请选择有效的国家或地区。',fr:'Choisissez un pays ou une région valide.',ja:'有効な国・地域を選択してください。'},
    'Enter a place name before selecting a country or region.': {zh:'请选择国家或地区前先填写地点名称。',fr:'Saisissez un lieu avant de sélectionner un pays ou une région.',ja:'国・地域を選ぶ前に地名を入力してください。'},
    'Database update required: run database/migrations/supabase-location-countries.sql in the Supabase SQL Editor, then retry. Nothing has been uploaded or saved.': {zh:'数据库需要更新：请在 Supabase SQL Editor 执行 database/migrations/supabase-location-countries.sql 后重试。尚未上传或保存任何内容。',fr:'Mise à jour requise : exécutez database/migrations/supabase-location-countries.sql dans Supabase SQL Editor, puis réessayez. Aucun fichier ni donnée n’a été enregistré.',ja:'データベース更新が必要です。database/migrations/supabase-location-countries.sql を実行してから再試行してください。'},
    'Saved places': {zh:'常用地点',fr:'Lieux enregistrés',ja:'保存済みの場所'},
    'Choose a place': {zh:'选择地点',fr:'Choisir un lieu',ja:'場所を選択'},
    'Search locations': {zh:'搜索地点',fr:'Rechercher un lieu',ja:'場所を検索'},
    'Location candidates': {zh:'地点候选',fr:'Lieux proposés',ja:'候補地'},
    'Location confirmed': {zh:'地点已确认',fr:'Lieu confirmé',ja:'撮影地確定済み'},
    'Location not confirmed': {zh:'地点待确认',fr:'Lieu non confirmé',ja:'撮影地未確定'},
    'No location selected': {zh:'尚未选择地点',fr:'Aucun lieu sélectionné',ja:'撮影地未選択'},
    'Selected location preview': {zh:'所选地点预览',fr:'Aperçu du lieu sélectionné',ja:'選択した場所のプレビュー'},
    'Open detailed map': {zh:'打开详细地图',fr:'Ouvrir la carte détaillée',ja:'詳細マップを開く'},
    'Set location manually': {zh:'手动设置位置',fr:'Définir la position manuellement',ja:'座標を手動設定'},
    'Latitude': {zh:'纬度',fr:'Latitude',ja:'緯度'},
    'Longitude': {zh:'经度',fr:'Longitude',ja:'経度'},
    'Confirm coordinates': {zh:'确认坐标',fr:'Confirmer les coordonnées',ja:'座標を確定'},
    'Keep location unconfirmed': {zh:'保留为待定位地点',fr:'Garder le lieu non confirmé',ja:'未確定のままにする'},
    'Enter a place name first': {zh:'请先填写地点名称',fr:'Saisissez d’abord un nom de lieu',ja:'先に地名を入力してください'},
    'Enter at least two characters': {zh:'请输入至少两个字符',fr:'Saisissez au moins deux caractères',ja:'2文字以上入力してください'},
    'Searching locations...': {zh:'正在搜索地点…',fr:'Recherche de lieux…',ja:'場所を検索中…'},
    'Select a location to confirm': {zh:'请选择并确认地点',fr:'Sélectionnez un lieu pour le confirmer',ja:'確定する場所を選択してください'},
    'No matching location. The photo can still be saved.': {zh:'未找到匹配地点，照片仍可保存。',fr:'Aucun lieu trouvé. La photo peut être enregistrée.',ja:'一致する場所が見つかりませんでしたが、そのまま保存できます。'},
    'Location search unavailable. The photo can still be saved.': {zh:'地点搜索暂不可用，照片仍可保存。',fr:'Recherche indisponible. La photo peut être enregistrée.',ja:'場所検索は現在利用できませんが、そのまま保存できます。'},
    'Enter valid latitude and longitude': {zh:'请输入有效的纬度和经度',fr:'Saisissez une latitude et une longitude valides',ja:'有効な緯度と経度を入力してください'},
    'Map preview unavailable. Search or enter coordinates instead.': {zh:'地图预览暂不可用，请搜索地点或输入坐标。',fr:'Aperçu indisponible. Recherchez un lieu ou saisissez ses coordonnées.',ja:'地図プレビューは利用できません。検索するか座標を入力してください。'},
    'Date taken': {zh:'拍摄日期',fr:'Date de prise de vue',ja:'撮影日'},
    'Display order (lower comes first)': {zh:'显示顺序（数值越小越靠前）',fr:'Ordre d’affichage (le plus petit en premier)',ja:'表示順（小さい数値が先頭）'},
    'Advanced ordering': {zh:'高级排序',fr:'Ordre avancé',ja:'詳細並び替え'},
    'Move up': {zh:'上移',fr:'Monter',ja:'上へ移動'},
    'Move down': {zh:'下移',fr:'Descendre',ja:'下へ移動'},
    'Normalize photo order': {zh:'整理照片顺序',fr:'Renuméroter les photos',ja:'並び順を整理'},
    'Discard unsaved changes?': {zh:'放弃尚未保存的修改？',fr:'Abandonner les modifications non enregistrées ?',ja:'未保存の変更を破棄しますか？'},
    'Order already used by': {zh:'此编号已被占用',fr:'Numéro déjà utilisé par',ja:'この番号はすでに使用中です：'},
    'Saving inserts this photo before that position.': {zh:'保存后将插入该位置之前。',fr:'La photo sera insérée avant cette position.',ja:'保存するとこの位置の前に挿入されます。'},
    'This order is already used. Insert this photo before that position?': {zh:'此编号已被占用，要将这张照片插入该位置之前吗？',fr:'Ce numéro est déjà utilisé. Insérer cette photo avant cette position ?',ja:'この番号は使用中です。この位置の前に挿入しますか？'},
    'Renumber photos as 10, 20, 30 while keeping their current sequence?': {zh:'保持当前排列，将照片编号整理为 10、20、30……？',fr:'Renuméroter les photos 10, 20, 30 sans changer leur séquence ?',ja:'現在の順序を保ったまま 10, 20, 30… に振り直しますか？'},
    'Photo order normalized.': {zh:'照片顺序已整理。',fr:'Les photos ont été renumérotées.',ja:'写真の並び順を整理しました。'},
    'Photo order updated.': {zh:'照片顺序已更新。',fr:'Ordre des photos mis à jour.',ja:'写真の並び順を更新しました。'},
    'The order changed in another session. Refresh the list before saving.': {zh:'排序已在另一个页面中更改，请刷新列表后再保存。',fr:'L’ordre a changé dans une autre session. Actualisez la liste avant d’enregistrer.',ja:'別のセッションで並び順が変更されました。一覧を更新してから保存してください。'},
    'Database update required: run database/migrations/supabase-ordering.sql in the Supabase SQL Editor, then retry. Nothing has been saved.': {zh:'需要更新数据库：请在 Supabase SQL Editor 中执行 database/migrations/supabase-ordering.sql 后重试。尚未保存任何更改。',fr:'Mise à jour nécessaire : exécutez database/migrations/supabase-ordering.sql dans Supabase SQL Editor, puis réessayez. Aucune modification enregistrée.',ja:'データベース更新が必要です。database/migrations/supabase-ordering.sql を実行してから再試行してください。'},
    'Published (visible in the public collection)': {zh:'已发布（在公开作品集中可见）',fr:'Publié (visible dans la galerie publique)',ja:'公開（一般ギャラリーに表示）'},
    'Save changes': {zh:'保存更改',fr:'Enregistrer les modifications',ja:'変更を保存'},
    'Cancel': {zh:'取消',fr:'Annuler',ja:'キャンセル'},
    'Delete photograph permanently': {zh:'永久删除照片',fr:'Supprimer définitivement la photo',ja:'写真を完全に削除'},
    'Photo': {zh:'照片',fr:'Photo',ja:'写真'},
    'One photo at a time, up to 50 MB. Resized to 4000 pixels and converted to JPEG, up to 20 MiB after compression. EXIF is not retained.': {zh:'每次上传一张，最大 50 MB。图片会缩放至 4000 像素并转换为 JPEG，压缩后最大 20 MiB。不会保留 EXIF 信息。',fr:'Une photo à la fois, jusqu’à 50 Mo. Redimensionnée à 4 000 pixels et convertie en JPEG, jusqu’à 20 Mio après compression. Les données EXIF ne sont pas conservées.',ja:'1枚ずつ最大50MBまで。長辺4000pxのJPEG（圧縮後最大20MiB）に変換され、EXIFは保持されません。'},
    'Upload private draft': {zh:'上传为未公开草稿',fr:'Importer comme brouillon privé',ja:'非公開下書きとしてアップロード'},
    'Photographs (': {zh:'照片（',fr:'Photos (',ja:'写真 ('},
    'LOCATION ARCHIVE': {zh:'地点档案',fr:'ARCHIVES DES LIEUX',ja:'ロケーションアーカイブ'},
    'Photographic places': {zh:'影像中的地点',fr:'Lieux photographiés',ja:'写真に刻まれた場所'},
    'Explore the places behind the photographs.': {zh:'探索照片背后的地点。',fr:'Explorez les lieux derrière les photos.',ja:'写真が生まれた場所をたどる。'},
    'World map with photograph locations': {zh:'标记照片拍摄地点的世界地图',fr:'Carte du monde des lieux photographiés',ja:'写真の撮影地を示す世界地図'},
    'Locations could not be placed': {zh:'无法定位这些地点',fr:'Ces lieux n’ont pas pu être localisés',ja:'配置できなかった場所'},
    'Check that published photo locations contain a city or region name.': {zh:'请确认已发布照片的地点字段包含城市或地区名称。',fr:'Vérifiez que les lieux des photos publiées indiquent une ville ou une région.',ja:'公開写真の撮影地に都市名や地域名が含まれているか確認してください。'},
    'Locating photographs...': {zh:'正在定位照片…',fr:'Localisation des photos…',ja:'撮影地を特定中…'},
    'PHOTOGRAPHER': {zh:'摄影师',fr:'PHOTOGRAPHE',ja:'写真家'},
    'Published': {zh:'已发布',fr:'Publié',ja:'公開中'},
    'Unpublished (public image file)': {zh:'未发布（图片文件仍公开）',fr:'Non publié (fichier image public)',ja:'非公開（画像ファイルは公開状態）'},
    'Unpublished / private draft': {zh:'未发布 / 私人草稿',fr:'Non publié / brouillon privé',ja:'非公開 / 下書き'},
    'Edit': {zh:'编辑',fr:'Modifier',ja:'編集'},
    'Connecting to Supabase...': {zh:'正在连接 Supabase…',fr:'Connexion à Supabase…',ja:'Supabase に接続中…'},
    'Registration is closed. Only the configured administrator can edit.': {zh:'注册已关闭。只有指定管理员可以进行编辑。',fr:'Les inscriptions sont fermées. Seul l’administrateur configuré peut modifier le contenu.',ja:'新規登録は受け付けていません。指定された管理者のみ編集できます。'},
    'This account does not have administrator access.': {zh:'此账号没有管理员权限。',fr:'Ce compte ne dispose pas des droits administrateur.',ja:'このアカウントには管理者権限がありません。'},
    'Metadata export includes saved cloud photographs (including drafts) and bundled defaults, not image files or unsaved edits. Keep backups private.': {zh:'元数据导出包含已保存的云端照片（包括草稿）及内置默认信息，不包含图片或未保存的编辑。请妥善保管备份。',fr:'L’export de métadonnées inclut les photos enregistrées et les valeurs intégrées, mais pas les images ni les modifications non enregistrées. Gardez les sauvegardes privées.',ja:'メタデータ書き出しには下書きを含む写真情報が含まれますが、画像本体や未保存の編集は含まれません。非公開で保管してください。'},
    'Full backup and restore': {zh:'完整备份与恢复',fr:'Sauvegarde complète et restauration',ja:'完全バックアップと復元'},
    'Backups contain private drafts and images. Uploaded images were compressed; keep camera originals separately. Large backups are split into ZIP volumes of at most 256 MiB each. Allow multiple downloads if your browser asks, and select all volumes together to restore.': {zh:'备份包含私人草稿和图片，请妥善保管。上传图片已压缩，请另存相机原片。大型备份会拆分为多个 ZIP 分卷，每卷不超过 256 MiB。如浏览器询问，请允许多个下载；恢复时请一次选择全部分卷。',fr:'Les sauvegardes contiennent des brouillons privés et des images. Les images envoyées sont compressées ; conservez les originaux. Les grandes sauvegardes sont divisées en volumes ZIP de 256 Mio maximum. Autorisez les téléchargements multiples si le navigateur le demande et sélectionnez tous les volumes pour restaurer.',ja:'バックアップには非公開の下書きと画像が含まれます。アップロード画像は圧縮されているため元データは別途保管してください。大容量時は最大256MiBのZIP分割となり、復元時は全ファイルを選択してください。'},
    'Download full backup': {zh:'下载完整备份',fr:'Télécharger la sauvegarde complète',ja:'完全バックアップをダウンロード'},
    'Backing up images: {current} / {total}': {zh:'正在备份图片：{current} / {total}',fr:'Sauvegarde des images : {current} / {total}',ja:'画像をバックアップ中：{current} / {total}'},
    'Backup file': {zh:'备份文件',fr:'Fichier de sauvegarde',ja:'バックアップファイル'},
    'Backup files': {zh:'备份文件（可多选）',fr:'Fichiers de sauvegarde',ja:'バックアップファイル（複数選択可）'},
    'Preview restore': {zh:'预览恢复',fr:'Prévisualiser la restauration',ja:'復元をプレビュー'},
    'Restore after confirmation': {zh:'确认后恢复',fr:'Restaurer après confirmation',ja:'確認して復元'},
    'Photos to restore': {zh:'查看将要恢复的照片',fr:'Voir les photos à restaurer',ja:'復元対象の写真を表示'},
    'Overwrite existing photo': {zh:'覆盖已有照片',fr:'Remplacer la photo existante',ja:'既存の写真を上書き'},
    'Restore as private draft': {zh:'恢复为私人草稿',fr:'Restaurer comme brouillon privé',ja:'非公開下書きとして復元'},
    'Restore the previewed photos? Existing metadata may be overwritten.': {zh:'确定恢复预览中的照片吗？现有照片信息可能被覆盖。',fr:'Restaurer les photos prévisualisées ? Les métadonnées existantes peuvent être remplacées.',ja:'プレビューした写真を復元しますか？既存のメタデータが上書きされる場合があります。'},
    'Restore preview: {existing} existing photos overwritten, {added} missing photos restored as private drafts, {skipped} skipped. Existing publication states and photos outside the backup are preserved. Restored photos follow backup order; other photos follow afterwards.': {zh:'恢复预览：覆盖 {existing} 张已有照片，恢复 {added} 张缺失照片为私人草稿，跳过 {skipped} 张。保留已有照片的公开状态及备份以外的照片；恢复的照片按备份排序，其他照片排在后面。',fr:'Aperçu : {existing} photos existantes remplacées, {added} photos restaurées comme brouillons privés, {skipped} ignorées. La publication actuelle et les autres photos sont conservées. Les photos restaurées suivent l’ordre de la sauvegarde, puis les autres.',ja:'復元プレビュー：既存 {existing} 枚を上書き、不足 {added} 枚を非公開下書きとして復元、{skipped} 枚をスキップ。既存の公開状態とバックアップ外の写真は保持されます。'},
    'Review the restore preview before confirming.': {zh:'请检查恢复预览后再确认。',fr:'Vérifiez l’aperçu avant de confirmer.',ja:'確定前に復元プレビューを確認してください。'},
    'Bundled image needs manual deployment': {zh:'内置图片需要手动重新部署',fr:'Image intégrée à redéployer manuellement',ja:'同梱画像は手動デプロイが必要です'},
    'Image missing or invalid in Storage': {zh:'存储中的图片缺失或无效',fr:'Image absente ou invalide dans le stockage',ja:'ストレージ内の画像が不足または無効です'},
    'Restore completed: {restored} photos. {skipped} skipped.': {zh:'恢复完成：{restored} 张，跳过 {skipped} 张。',fr:'Restauration terminée : {restored} photos, {skipped} ignorées.',ja:'復元完了：{restored} 枚、スキップ {skipped} 枚。'},
    'Full backup download requested. Check your downloads and keep it private.': {zh:'已请求下载完整备份，请检查下载并妥善保管。',fr:'Téléchargement de la sauvegarde demandé. Vérifiez vos téléchargements et gardez-la privée.',ja:'完全バックアップのダウンロードを開始しました。非公開で保管してください。'},
    'Requested {count} backup volume downloads. Allow all downloads and verify every part using Preview restore.': {zh:'已请求下载 {count} 个备份分卷。请允许所有下载，并使用“预览恢复”检查全部分卷。',fr:'Téléchargement de {count} volumes demandé. Autorisez tous les téléchargements et vérifiez chaque partie avec l’aperçu de restauration.',ja:'{count} 個の分割バックアップをダウンロードします。すべて許可し「復元をプレビュー」で検証してください。'},
    'Backup volume download requested: {part}': {zh:'已请求下载备份分卷：{part}',fr:'Téléchargement du volume demandé : {part}',ja:'分割バックアップをダウンロード中：{part}'},
    'Choose a backup file first.': {zh:'请先选择备份文件。',fr:'Choisissez d’abord un fichier de sauvegarde.',ja:'先にバックアップファイルを選択してください。'},
    'Photographs changed during backup. Pause editing and retry.': {zh:'备份期间照片发生更改，请暂停编辑后重试。',fr:'Les photos ont changé pendant la sauvegarde. Suspendez les modifications et réessayez.',ja:'バックアップ中に写真が変更されました。編集を止めて再試行してください。'},
    'Photographs changed after the restore preview. Preview again.': {zh:'预览后照片发生更改，请重新预览。',fr:'Les photos ont changé après l’aperçu. Prévisualisez à nouveau.',ja:'プレビュー後に写真が変更されました。もう一度プレビューしてください。'},
    'Database update required: run database/migrations/supabase-backup-restore.sql before restoring.': {zh:'恢复前需要在 Supabase SQL Editor 执行 database/migrations/supabase-backup-restore.sql。',fr:'Avant la restauration, exécutez database/migrations/supabase-backup-restore.sql dans Supabase SQL Editor.',ja:'復元前に Supabase SQL Editor で database/migrations/supabase-backup-restore.sql を実行してください。'},
    'Invalid photograph in backup.': {zh:'备份中的照片信息无效。',fr:'Photo invalide dans la sauvegarde.',ja:'バックアップ内の写真データが無効です。'},
    'Invalid backup photograph list.': {zh:'备份中的照片列表无效。',fr:'Liste de photos de sauvegarde invalide.',ja:'バックアップの写真一覧が無効です。'},
    'Duplicate photograph in backup.': {zh:'备份中存在重复照片。',fr:'Photo en double dans la sauvegarde.',ja:'バックアップ内に重複した写真があります。'},
    'Invalid bundled image name.': {zh:'内置图片文件名无效。',fr:'Nom d’image intégrée invalide.',ja:'同梱画像ファイル名が無効です。'},
    'Bundled image unavailable': {zh:'内置图片不可用',fr:'Image intégrée indisponible',ja:'同梱画像を利用できません'},
    'Invalid ZIP archive.': {zh:'ZIP 备份文件无效。',fr:'Archive ZIP invalide.',ja:'無効なZIPアーカイブです。'},
    'Unsupported or oversized ZIP archive.': {zh:'ZIP 备份不受支持或过大。',fr:'Archive ZIP non prise en charge ou trop volumineuse.',ja:'未対応または容量超過のZIPアーカイブです。'},
    'Invalid ZIP directory.': {zh:'ZIP 目录无效。',fr:'Répertoire ZIP invalide.',ja:'無効なZIPディレクトリです。'},
    'Unsupported ZIP entry.': {zh:'ZIP 文件项不受支持。',fr:'Entrée ZIP non prise en charge.',ja:'未対応のZIPエントリです。'},
    'Invalid ZIP entry name.': {zh:'ZIP 文件名无效。',fr:'Nom d’entrée ZIP invalide.',ja:'無効なZIPエントリ名です。'},
    'Backup exceeds the 512 MiB browser limit.': {zh:'备份超过浏览器 512 MiB 上限。',fr:'La sauvegarde dépasse la limite de 512 Mio du navigateur.',ja:'バックアップがブラウザ上限（512 MiB）を超えています。'},
    'Backup exceeds the browser limit.': {zh:'备份超过浏览器上限。',fr:'La sauvegarde dépasse la limite du navigateur.',ja:'バックアップがブラウザ上限を超えています。'},
    'Image is empty': {zh:'图片文件为空',fr:'Image vide',ja:'画像ファイルが空です'},
    'Invalid JPEG image': {zh:'JPEG 图片无效',fr:'Image JPEG invalide',ja:'無効なJPEG画像です'},
    'ZIP entry failed checksum': {zh:'ZIP 文件条目校验失败',fr:'Échec du contrôle d’une entrée ZIP',ja:'ZIPエントリのチェックサム検証に失敗しました'},
    'Invalid backup volume limit.': {zh:'备份分卷大小限制无效。',fr:'Limite de volume de sauvegarde invalide.',ja:'バックアップ分割サイズ制限が無効です。'},
    'Backup metadata exceeds a single volume.': {zh:'备份元数据过大，无法放入单个分卷。',fr:'Les métadonnées dépassent la taille d’un volume.',ja:'メタデータが単一ボリュームの上限を超えています。'},
    'Backup metadata exceeds the 32 MiB limit.': {zh:'备份元数据超过 32 MiB 上限。',fr:'Les métadonnées dépassent la limite de 32 Mio.',ja:'メタデータが32 MiB上限を超えています。'},
    'Backup contains too many files.': {zh:'备份文件数量超过限制。',fr:'La sauvegarde contient trop de fichiers.',ja:'バックアップ内のファイル数が上限を超えています。'},
    'Backup volume exceeds the 256 MiB limit.': {zh:'备份分卷超过 256 MiB 限制。',fr:'Le volume dépasse la limite de 256 Mio.',ja:'バックアップボリュームが256 MiB上限を超えています。'},
    'A backup image is too large for one volume.': {zh:'单张图片超过分卷容量限制。',fr:'Une image dépasse la taille maximale d’un volume.',ja:'単一の画像がボリューム上限を超えています。'},
    'Invalid backup manifest.': {zh:'备份清单无效。',fr:'Manifeste de sauvegarde invalide.',ja:'無効なバックアップマニフェストです。'},
    'Select ZIP volumes only, or one legacy metadata JSON file.': {zh:'请只选择 ZIP 分卷，或只选择一个旧版元数据 JSON 文件。',fr:'Sélectionnez uniquement les volumes ZIP ou un seul ancien fichier JSON.',ja:'ZIPボリュームのみ、または旧形式JSONファイル1つを選択してください。'},
    'Do not mix legacy backups and ZIP volumes.': {zh:'请勿混合选择旧版备份和 ZIP 分卷。',fr:'Ne mélangez pas les anciennes sauvegardes et les volumes ZIP.',ja:'旧形式バックアップとZIPボリュームを混在させないでください。'},
    'Invalid or oversized backup volume.': {zh:'备份分卷无效或超过大小限制。',fr:'Volume invalide ou trop volumineux.',ja:'無効または容量超過のバックアップボリュームです。'},
    'Invalid or incomplete backup volumes.': {zh:'备份分卷无效或不完整。',fr:'Volumes de sauvegarde invalides ou incomplets.',ja:'無効または不完全なバックアップボリュームです。'},
    'Backup volumes are missing, duplicated, or from different backups.': {zh:'备份分卷缺失、重复或来自不同备份。',fr:'Volumes manquants, en double ou issus de sauvegardes différentes.',ja:'ボリュームが不足・重複しているか、別のバックアップのものです。'},
    'Backup contains duplicate image entries.': {zh:'备份中存在重复的图片文件。',fr:'La sauvegarde contient des entrées d’image en double.',ja:'バックアップ内に重複する画像ファイルがあります。'},
    'Backup restore support is unavailable.': {zh:'备份恢复功能不可用。',fr:'La restauration des sauvegardes est indisponible.',ja:'バックアップ復元機能を利用できません。'},
    'Preview a restorable backup first.': {zh:'请先预览可以恢复的备份。',fr:'Prévisualisez d’abord une sauvegarde restaurable.',ja:'先に復元可能なバックアップをプレビューしてください。'},
    'Restore response could not be confirmed.': {zh:'无法确认恢复结果。',fr:'Le résultat de la restauration n’a pas pu être confirmé.',ja:'復元結果を確認できませんでした。'},
    'Check the photo list before retrying.': {zh:'请先检查照片列表，再重试。',fr:'Vérifiez la liste des photos avant de réessayer.',ja:'再試行する前に写真一覧を確認してください。'},
    'Storage objects may need review': {zh:'可能需要检查以下存储对象',fr:'Objets de stockage à vérifier',ja:'確認が必要なストレージオブジェクト'},
    'Unsupported metadata backup.': {zh:'不支持此元数据备份。',fr:'Sauvegarde de métadonnées non prise en charge.',ja:'未対応のメタデータバックアップです。'},
    'Backup belongs to a different project.': {zh:'此备份属于其他项目。',fr:'Cette sauvegarde appartient à un autre projet.',ja:'別のプロジェクトのバックアップです。'},
    'Unsupported backup or different project.': {zh:'备份格式不受支持或属于其他项目。',fr:'Sauvegarde non prise en charge ou issue d’un autre projet.',ja:'未対応のバックアップ、または別プロジェクトのものです。'},
    'Invalid backup image entry.': {zh:'备份中的图片记录无效。',fr:'Entrée d’image invalide dans la sauvegarde.',ja:'バックアップ内の画像エントリが無効です。'},
    'Backup image failed verification': {zh:'备份图片校验失败',fr:'Échec de vérification de l’image sauvegardée',ja:'バックアップ画像の検証に失敗しました'},
    'Backup contains unlisted files.': {zh:'备份包含未列出的文件。',fr:'La sauvegarde contient des fichiers non répertoriés.',ja:'リストにないファイルがバックアップに含まれています。'},
    'Backup is missing image': {zh:'备份缺少图片',fr:'Image absente de la sauvegarde',ja:'バックアップに不足している画像'},
    'Use Published in the editor to publish or unpublish any work. New uploads start as private drafts; unpublished bundled images are not private files. Keep original photos backed up.': {zh:'在编辑器中使用“已发布”来发布或撤下作品。新上传的照片默认是私人草稿；取消发布的内置图片并非私有文件。请备份原始照片。',fr:'Utilisez « Publié » dans l’éditeur pour publier ou retirer une œuvre. Les nouveaux envois sont des brouillons privés ; les images intégrées non publiées ne sont pas privées. Conservez une sauvegarde des originaux.',ja:'編集画面の「公開」で表示を切り替えられます。新規アップロードは非公開下書きになります。元写真は必ず別途バックアップしてください。'},
    'Import adds metadata for the 25 bundled photographs without overwriting edits. Existing image files remain on Netlify.': {zh:'导入会为 25 张内置照片添加信息，不会覆盖已有编辑。现有图片文件仍保存在 Netlify。',fr:'L’import ajoute les métadonnées des 25 photos intégrées sans écraser les modifications. Les fichiers image restent sur Netlify.',ja:'インポートは既存編集を上書きせず同梱25枚のメタデータを追加します。画像ファイルはNetlifyに残ります。'},
    'All Works': {zh:'全部作品',fr:'Toutes les œuvres',ja:'すべて'},
    'Nature': {zh:'自然',fr:'Nature',ja:'自然'},
    'Street': {zh:'街头',fr:'Rue',ja:'ストリート'},
    'Everyday Life': {zh:'日常生活',fr:'Vie quotidienne',ja:'日常'},
    'Architecture': {zh:'建筑',fr:'Architecture',ja:'建築'},
    'No matching photographs': {zh:'没有匹配的照片',fr:'Aucune photo correspondante',ja:'該当する写真はありません'},
    'Photography categories': {zh:'摄影分类',fr:'Catégories photographiques',ja:'写真カテゴリー'},
    'Additional filters': {zh:'其他筛选',fr:'Filtres supplémentaires',ja:'絞り込み'},
    'Tag': {zh:'标签',fr:'Tag',ja:'タグ'},
    'All tags': {zh:'所有标签',fr:'Tous les tags',ja:'すべてのタグ'},
    'Filter by tag': {zh:'按标签筛选',fr:'Filtrer par tag',ja:'タグで絞り込む'},
    'All locations': {zh:'所有地点',fr:'Tous les lieux',ja:'すべての撮影地'},
    'Filter by location': {zh:'按地点筛选',fr:'Filtrer par lieu',ja:'撮影地で絞り込む'},
    'Find a moment': {zh:'寻找一个瞬间',fr:'Rechercher un instant',ja:'瞬間を探す'},
    'Search photos, tags or locations': {zh:'搜索照片、标签或地点',fr:'Rechercher des photos, tags ou lieux',ja:'写真・タグ・撮影地を検索'},
    'Filtered by': {zh:'当前筛选',fr:'Filtré par',ja:'絞り込み中'},
    'Clear all': {zh:'清除全部',fr:'Tout effacer',ja:'すべて解除'},
    'No moments found': {zh:'没有找到相关瞬间',fr:'Aucun instant trouvé',ja:'該当する写真が見つかりません'},
    'View all works': {zh:'查看全部作品',fr:'Voir toutes les œuvres',ja:'すべての作品を見る'},
    'View previous photograph': {zh:'查看上一张照片',fr:'Voir la photo précédente',ja:'前の写真を見る'},
    'View next photograph': {zh:'查看下一张照片',fr:'Voir la photo suivante',ja:'次の写真を見る'},
    'Previous slide': {zh:'上一张幻灯片',fr:'Diapositive précédente',ja:'前のスライド'},
    'Next slide': {zh:'下一张幻灯片',fr:'Diapositive suivante',ja:'次のスライド'},
    'Previous photograph': {zh:'上一张照片',fr:'Photo précédente',ja:'前の写真'},
    'Next photograph': {zh:'下一张照片',fr:'Photo suivante',ja:'次の写真'},
    'Close photograph': {zh:'关闭照片',fr:'Fermer la photo',ja:'写真を閉じる'},
    'Black-and-white photograph of a bird on a wire against the sky': {zh:'天空背景下，鸟儿停在电线上的黑白照片',fr:'Photographie en noir et blanc d’un oiseau sur un fil devant le ciel',ja:'空を背景に電線にとまる鳥のモノクロ写真'},
    'Selected photographs': {zh:'精选照片',fr:'Photos choisies',ja:'セレクト作品'},
    'This week': {zh:'本周动态',fr:'Cette semaine',ja:'今週の新着'},
    'NEW THIS WEEK': {zh:'本周新作',fr:'NOUVEAUTÉS DE LA SEMAINE',ja:'今週の新作'},
    'This week in photographs': {zh:'本周影像',fr:'Cette semaine en images',ja:'今週の写真から'},
    'A few places, moments, and photographs from this week.': {zh:'这一周走过的地方、遇见的片刻与拍下的照片。',fr:'Quelques lieux, instants et photographies de cette semaine.',ja:'今週歩いた場所、出会った瞬間、そして切り取った写真たち。'},
    'Close weekly update': {zh:'关闭本周动态',fr:'Fermer les nouvelles de la semaine',ja:'今週の新着を閉じる'},
    'Location not specified': {zh:'未注明地点',fr:'Lieu non précisé',ja:'撮影地未設定'},
    'THE VISUAL ARCHIVE': {zh:'视觉档案',fr:'ARCHIVES VISUELLES',ja:'ビジュアルアーカイブ'},
    'A DIFFERENT PERSPECTIVE': {zh:'另一种视角',fr:'UN AUTRE REGARD',ja:'もうひとつの視点'},
    'The collected moments': {zh:'收集而来的瞬间',fr:'Instants recueillis',ja:'集めた瞬間たち'},
    'Open skies, quiet waters, and the world beyond the city.': {zh:'开阔的天空、平静的水面，以及城市之外的世界。',fr:'Ciels ouverts, eaux calmes et monde au-delà de la ville.',ja:'広がる空、静かな水面、そして街の外に広がる世界。'},
    'Human moments within the rhythms of the city.': {zh:'城市节奏中的人间片刻。',fr:'Des instants humains au rythme de la ville.',ja:'都市のリズムの中に息づく人々の瞬間。'},
    'Small observations from everyday life.': {zh:'来自日常生活的细微观察。',fr:'De petites observations du quotidien.',ja:'日々の暮らしの中にあるささやかな発見。'},
    'Finding order between light, lines, and space.': {zh:'在光线、线条与空间之间寻找秩序。',fr:'Trouver un équilibre entre lumière, lignes et espace.',ja:'光と線、空間のあいだに秩序を見いだす。'},
    'A conversation with the world, one frame at a time.': {zh:'以一帧一帧的影像，与世界对话。',fr:'Un dialogue avec le monde, image après image.',ja:'一コマずつ、世界と交わす静かな対話。'},
    'BEHIND THE LENS': {zh:'镜头之后',fr:'DERRIÈRE L’OBJECTIF',ja:'レンズの向こう側'},
    'Beyond the frame': {zh:'画面之外',fr:'Au-delà du cadre',ja:'フレームの外へ'},
    'STAY CURIOUS. KEEP WANDERING.': {zh:'保持好奇，继续漫游。',fr:'RESTEZ CURIEUX. CONTINUEZ À EXPLORER.',ja:'好奇心を抱き、歩き続ける。'},
    'PHOTO JOURNAL': {zh:'摄影日记',fr:'JOURNAL PHOTO',ja:'フォトジャーナル'},
    'Get in touch': {zh:'联系我',fr:'Me contacter',ja:'お問い合わせ'},
    "LET'S CONNECT": {zh:'保持联系',fr:'RESTONS EN CONTACT',ja:'コンタクト'},
    'For collaborations, prints, or simply to say hello.': {zh:'欢迎洽谈合作、照片冲印，或只是打个招呼。',fr:'Pour collaborer, commander des tirages ou simplement dire bonjour.',ja:'お仕事のご相談、プリントのお問い合わせ、またはちょっとしたご挨拶でもお気軽にどうぞ。'},
    'Add me by WeChat ID': {zh:'可通过微信号添加我',fr:'Ajoutez-moi avec mon identifiant WeChat',ja:'WeChat ID で追加'},
    'Rednote': {zh:'小红书',fr:'Rednote',ja:'Rednote（小紅書）'},
    'Find me by Rednote ID': {zh:'可通过小红书号搜索我',fr:'Retrouvez-moi avec mon identifiant Rednote',ja:'Rednote ID で検索'},
    'Website repository': {zh:'本站开源仓库',fr:'Dépôt du site',ja:'サイトのリポジトリ'},
    'Perspectives': {zh:'视角',fr:'Perspectives',ja:'視点'},
    'Tags': {zh:'标签',fr:'Tags',ja:'タグ'},
    'Recent photographs': {zh:'近期作品',fr:'Photos récentes',ja:'最近の作品'},
    'Moments worth pausing for': {zh:'值得驻足的瞬间',fr:'Des instants qui méritent une pause',ja:'立ち止まりたくなる瞬間'},
    'All works': {zh:'全部作品',fr:'Toutes les œuvres',ja:'すべての作品'},
    'Explore the collection': {zh:'浏览作品集',fr:'Explorer la collection',ja:'コレクションを見る'},
    'PERSONAL ARCHIVE / VISUAL JOURNAL': {zh:'个人档案 / 视觉日记',fr:'ARCHIVES PERSONNELLES / JOURNAL VISUEL',ja:'パーソナルアーカイブ / ビジュアルジャーナル'},
    'The extraordinary in the everyday.': {zh:'于日常之中，发现非凡。',fr:'L’extraordinaire au cœur du quotidien.',ja:'日常の中に宿る非日常。'},
    'A LIFE THROUGH THE LENS': {zh:'镜头记录生活',fr:'UNE VIE À TRAVERS L’OBJECTIF',ja:'レンズ越しの日々'},
    'Quiet moments.': {zh:'静谧片刻。',fr:'Instants silencieux.',ja:'静かな瞬間。'},
    'Lasting impressions.': {zh:'留下长久印象。',fr:'Impressions durables.',ja:'心に残り続ける余韻。'},
    'MOMENTS, NOT JUST PHOTOGRAPHS.': {zh:'记录瞬间，不止于照片。',fr:'DES INSTANTS, BIEN PLUS QUE DES PHOTOS.',ja:'ただの写真ではなく、瞬間そのものを。'},
    'SELECTED MOMENTS': {zh:'精选瞬间',fr:'INSTANTS CHOISIS',ja:'選ばれた瞬間'},
    'Slow down. Look closer.': {zh:'慢下来，再靠近一些。',fr:'Ralentissez. Regardez de plus près.',ja:'歩みを緩め、目を凝らす。'},
    'Photography, everyday life, and the person behind the lens.': {zh:'摄影、日常生活，以及镜头背后的人。',fr:'Photographie, vie quotidienne et personne derrière l’objectif.',ja:'写真と日常、そしてレンズの後ろにいる人。'},
    'About the photographer': {zh:'关于摄影师',fr:'À propos du photographe',ja:'写真家について'},
    'THROUGH THE FINDER': {zh:'取景器之后',fr:'DANS LE VISEUR',ja:'ファインダー越しに'},
    'Instruments': {zh:'创作器具',fr:'Instruments',ja:'使用機材'},
    'Two formats — 3:2 rangefinders for fleeting street rhythm and a 6×6 square frame for slower contemplation.': {zh:'两种画幅——用 3:2 旁轴捕捉街头流动的瞬间，用 6×6 方形中画幅放慢脚步、凝视秩序。',fr:'Deux formats — le 3:2 télémétrique pour le rythme de la rue, le carré 6×6 pour la contemplation.',ja:'ふたつのフォーマット——街の移ろいを捉える3:2レンジファインダーと、静かに向き合う6×6の正方形。'},
    '35mm Film': {zh:'35mm 胶片',fr:'Film 35 mm',ja:'35mm フィルム'},
    'Full-Frame CCD': {zh:'全画幅 CCD',fr:'CCD plein format',ja:'フルサイズ CCD'},
    '120 Film': {zh:'120 胶片',fr:'Film 120',ja:'120 フィルム'},
    'Pure mechanical rhythm and silver halide grain. Built for quiet intuition and unhurried moments on the street.': {zh:'纯粹的机械节奏与银盐颗粒，在街头依靠直觉按下快门，把等待交给冲洗与暗房。',fr:'Mécanique pure et grain argentique, pensé pour l’intuition et les instants discrets de la rue.',ja:'純粋な機械式のリズムと銀塩の粒子。街角での静かな直感と、急がない瞬間のために。'},
    'Compact rangefinder handling with classic CCD tonal depth — responsive to sudden light, shadow, and geometry.': {zh:'延续经典旁轴手感与沉稳的 CCD 影调，轻巧敏捷，适合捕捉转瞬即逝的光影与几何。',fr:'Prise en main télémétrique et profondeur tonale CCD, réactif face aux jeux soudains d’ombre et de lumière.',ja:'軽快なレンジファインダーの操作感と、深みのあるCCDの階調。不意の光と影、幾何学に呼応する。'},
    'Waist-level viewing slows everything down. Every square frame invites stillness, symmetry, and deliberate composition.': {zh:'低头凝视腰平取景器让节奏慢下来，每一格 6×6 方形画面都是一次安静而克制的构图。',fr:'La visée poitrine ralentit le regard ; chaque cadre carré invite au calme et à l’équilibre géométrique.',ja:'ウエストレベルファインダーを覗き込むことで時間が緩む。正方形の一コマが静寂と端正な構図を導く。'},
    'About Jiaqi': {zh:'关于 Jiaqi',fr:'À propos de Jiaqi',ja:'Jiaqi について'},
    'SHANGHAI, CHINA': {zh:'中国上海',fr:'SHANGHAI, CHINE',ja:'上海、中国'},
    'About & contact': {zh:'关于与联系',fr:'À propos et contact',ja:'概要・お問い合わせ'},
    'No location data yet': {zh:'暂时没有地点信息',fr:'Aucune donnée de localisation pour le moment',ja:'位置情報がまだありません'},
    'Add a city or region to a published photograph to place it on the map.': {zh:'为已发布的照片填写城市或地区，即可在地图上标记。',fr:'Ajoutez une ville ou une région à une photo publiée pour la placer sur la carte.',ja:'公開写真に都市や地域を設定するとマップ上に表示されます。'},
    'Map data © OpenStreetMap contributors': {zh:'地图数据 © OpenStreetMap 贡献者',fr:'Données cartographiques © contributeurs OpenStreetMap',ja:'地図データ © OpenStreetMap contributors'},
    'Switch to 3D globe': {zh:'切换到三维地球',fr:'Passer au globe 3D',ja:'3D 地球儀に切替'},
    'Switch to flat map': {zh:'切换到平面地图',fr:'Passer à la carte 2D',ja:'平面マップに切替'},
    'View the Moon': {zh:'查看月球',fr:'Voir la Lune',ja:'月を見る'},
    'Return to Earth': {zh:'返回地球',fr:'Revenir sur Terre',ja:'地球に戻る'},
    'View Apollo 11 photographs': {zh:'查看阿波罗 11 号照片',fr:'Voir les photographies d’Apollo 11',ja:'アポロ11号の写真を見る'},
    'THE MOON / LOCATION': {zh:'月球 / 地点',fr:'LA LUNE / LIEU',ja:'月 / ロケーション'},
    'Apollo 11 · Tranquility Base': {zh:'阿波罗 11 号 · 静海基地',fr:'Apollo 11 · Base de la Tranquillité',ja:'アポロ11号 · 静かの基地'},
    'Close location': {zh:'关闭地点',fr:'Fermer le lieu',ja:'場所を閉じる'},
    'Astronaut bootprint on the lunar surface': {zh:'月球表面的宇航员靴印',fr:'Empreinte de botte d’un astronaute sur la Lune',ja:'月面に残された宇宙飛行士の足跡'},
    'Easter egg: this photograph was taken by NASA, not by me.': {zh:'这张不是我拍的。',fr:'Œuf de Pâques : cette photographie vient de la NASA, pas de moi.',ja:'イースターエッグ：この写真はNASAが撮影したもので、私の作品ではありません。'},
    'Zoom in': {zh:'放大地图',fr:'Zoom avant',ja:'拡大'},
    'Zoom out': {zh:'缩小地图',fr:'Zoom arrière',ja:'縮小'},
    'Photograph detail': {zh:'照片细节',fr:'Détail de la photographie',ja:'写真の詳細'},
    'Image zoom': {zh:'照片缩放',fr:'Zoom de la photographie',ja:'画像ズーム'},
    'Zoom photograph in': {zh:'放大照片',fr:'Agrandir la photographie',ja:'写真を拡大'},
    'Zoom photograph out': {zh:'缩小照片',fr:'Réduire la photographie',ja:'写真を縮小'},
    'Fit photograph': {zh:'显示完整照片',fr:'Afficher toute la photographie',ja:'全体を表示'},
    'Image pixel scale': {zh:'图像像素比例',fr:'Échelle des pixels de l’image',ja:'画像の表示倍率'},
    'Rate this photograph': {zh:'为这张照片评分',fr:'Noter cette photographie',ja:'この写真を評価する'},
    '1 out of 5': {zh:'5 分中的 1 分',fr:'1 sur 5',ja:'5段階中 1'},
    '2 out of 5': {zh:'5 分中的 2 分',fr:'2 sur 5',ja:'5段階中 2'},
    '3 out of 5': {zh:'5 分中的 3 分',fr:'3 sur 5',ja:'5段階中 3'},
    '4 out of 5': {zh:'5 分中的 4 分',fr:'4 sur 5',ja:'5段階中 4'},
    '5 out of 5': {zh:'5 分中的 5 分',fr:'5 sur 5',ja:'5段階中 5'},
    'Try another hobby.': {zh:'摄影的第一桶金是卖相机',fr:'Essaie un autre passe-temps.',ja:'別の趣味を探したほうがいいかも。'},
    'Poor camera you have.': {zh:'相机问题',fr:'C’est la faute de l’appareil.',ja:'これはカメラのせい。'},
    'Fine, just fine.': {zh:'NPC',fr:'Ça va, sans plus.',ja:'まあまあ、普通。'},
    'Not bad.': {zh:'行',fr:'Pas mal.',ja:'悪くない。'},
    'Like it.': {zh:'不错',fr:'J’aime bien.',ja:'好き。'},
    'Your rating is saved only in this browser.': {zh:'你的评分仅保存在此浏览器中。',fr:'Votre note est enregistrée uniquement dans ce navigateur.',ja:'評価はこのブラウザ内のみに保存されます。'},
    'One rating per photograph. You can change your score later.': {zh:'每张照片可评一次，之后可以修改分数。',fr:'Une note par photo, modifiable à tout moment.',ja:'1枚につき1回評価でき、後から変更することもできます。'},
    'Could not save your rating on this device.': {zh:'无法在此设备上保存评分。',fr:'Impossible d’enregistrer votre note sur cet appareil.',ja:'この端末に評価を保存できませんでした。'},
    'Community rating': {zh:'社区评分',fr:'Note de la communauté',ja:'みんなの評価'},
    'Community summary appears after five ratings.': {zh:'累计达到 5 份评分后显示社区统计。',fr:'La moyenne apparaît à partir de cinq notes.',ja:'5件以上の評価が集まると集計が表示されます。'},
    'Community ratings could not be loaded. Please try again later.': {zh:'暂时无法读取社区评分，请稍后重试。',fr:'Impossible de charger les notes. Réessayez plus tard.',ja:'みんなの評価を読み込めませんでした。しばらくしてからお試しください。'},
    'Community rating could not be submitted. Your score is saved on this browser.': {zh:'社区评分提交失败，你的分数已保存在此浏览器中。',fr:'Envoi impossible. Votre note reste enregistrée dans ce navigateur.',ja:'評価を送信できませんでした。点数はこのブラウザに保存されています。'},
    'Community ratings are not configured yet. Please try again later.': {zh:'社区评分尚未完成配置，请稍后重试。',fr:'Les notes communautaires ne sont pas encore configurées. Réessayez plus tard.',ja:'みんなの評価はまだ設定されていません。しばらくしてからお試しください。'},
    'Retry sending rating': {zh:'重试提交评分',fr:'Réessayer d’envoyer la note',ja:'評価を再送信'},
    'Submit my saved rating': {zh:'提交我之前保存的评分',fr:'Envoyer ma note enregistrée',ja:'保存済みの評価を送信'},
    '12 ratings': {zh:'12 份评分',fr:'12 notes',ja:'12 件の評価'},
    'Preview · sample data, not real ratings': {zh:'预览 · 示例数据，并非真实评分',fr:'Aperçu · données fictives, pas de vraies notes',ja:'プレビュー · サンプルデータ（実際の評価ではありません）'},
    'Reset map': {zh:'重置地图视图',fr:'Réinitialiser la carte',ja:'マップをリセット'},
    'Map controls': {zh:'地图缩放控制',fr:'Commandes de la carte',ja:'マップ操作'},
    'Map locations': {zh:'地图地点',fr:'Lieux sur la carte',ja:'マップ上の撮影地'},
    'The world map could not be loaded. Please check your connection and try again.': {zh:'世界地图加载失败，请检查网络后重试。',fr:'La carte du monde n’a pas pu être chargée. Vérifiez votre connexion et réessayez.',ja:'世界地図を読み込めませんでした。接続を確認して再試行してください。'},
    'View photographs from ': {zh:'查看拍摄于 ',fr:'Voir les photos prises à ',ja:'撮影地の写真を見る：'},
    'photographs': {zh:'张照片',fr:'photos',ja:'枚の写真'},
    'No footprints here yet': {zh:'这里暂时还没有内容',fr:'Il n’y a encore rien ici',ja:'ここにはまだ足跡がありません'},
    'Unable to load the next photographs. Please check your connection and try again.': {zh:'无法加载接下来的照片，请检查网络后重试。',fr:'Impossible de charger les photos suivantes. Vérifiez votre connexion et réessayez.',ja:'次の写真を読み込めませんでした。接続を確認して再試行してください。'},
    'Working...': {zh:'处理中…',fr:'Traitement en cours…',ja:'処理中…'},
    'Cloud connection unavailable. Reload to retry.': {zh:'云端连接不可用，请重新加载后重试。',fr:'Connexion cloud indisponible. Rechargez la page et réessayez.',ja:'クラウド接続を利用できません。再読み込みしてください。'}
    ,'Loading published photographs...': {zh:'正在加载已发布的照片…',fr:'Chargement des photos publiées…',ja:'公開中の写真を読み込み中…'}
    ,'The request failed. Please retry.': {zh:'请求失败，请重试。',fr:'La requête a échoué. Veuillez réessayer.',ja:'リクエストに失敗しました。再試行してください。'}
    ,'Administrator sign in is required.': {zh:'请先以管理员身份登录。',fr:'Connectez-vous en tant qu’administrateur.',ja:'管理者ログインが必要です。'}
    ,'Saved to the cloud. Public changes are visible on the next page load.': {zh:'已保存到云端。公开页面将在下次加载时显示更改。',fr:'Enregistré dans le cloud. Les modifications publiques apparaîtront au prochain chargement.',ja:'クラウドに保存しました。公開ページには次回読み込み時に反映されます。'}
    ,'Bundled metadata imported. Existing edits were preserved.': {zh:'已导入内置照片信息，现有编辑内容已保留。',fr:'Métadonnées intégrées importées. Les modifications existantes ont été conservées.',ja:'同梱メタデータをインポートしました。既存の編集内容は保持されています。'}
    ,'Private draft uploaded. Edit its details and check Published to release it.': {zh:'私人草稿已上传。编辑详情并勾选“已发布”即可公开。',fr:'Brouillon privé importé. Modifiez ses détails et cochez « Publié » pour le rendre public.',ja:'非公開下書きをアップロードしました。詳細を編集して「公開」にチェックすると公開されます。'}
    ,'Select a photograph first.': {zh:'请先选择一张照片。',fr:'Sélectionnez d’abord une photo.',ja:'先に写真を選択してください。'}
    ,'Nothing was saved. Check your permissions.': {zh:'没有保存任何内容，请检查权限。',fr:'Rien n’a été enregistré. Vérifiez vos autorisations.',ja:'何も保存されませんでした。権限を確認してください。'}
    ,'Only cloud uploads can be deleted here.': {zh:'这里只能删除上传到云端的照片。',fr:'Seules les photos envoyées dans le cloud peuvent être supprimées ici.',ja:'ここで削除できるのはクラウドにアップロードした写真のみです。'}
    ,'Photograph deleted.': {zh:'照片已删除。',fr:'Photo supprimée.',ja:'写真を削除しました。'}
    ,'List refreshed.': {zh:'列表已刷新。',fr:'Liste actualisée.',ja:'一覧を更新しました。'}
    ,'Signed out.': {zh:'已退出登录。',fr:'Vous êtes déconnecté.',ja:'ログアウトしました。'}
    ,'Supabase library could not load. Check your connection and reload.': {zh:'Supabase 库加载失败，请检查网络并重新加载。',fr:'La bibliothèque Supabase n’a pas pu être chargée. Vérifiez votre connexion et rechargez la page.',ja:'Supabase ライブラリを読み込めませんでした。接続を確認して再読み込みしてください。'}
    ,'This account is not the administrator.': {zh:'此账号不是配置的管理员。',fr:'Ce compte n’est pas l’administrateur configuré.',ja:'このアカウントは管理者ではありません。'}
    ,'Shanghai, China': {zh:'上海，中国',fr:'Shanghai, Chine',ja:'中国・上海'}
    ,'Shanghai, China / PHOTOGRAPHER': {zh:'上海，中国 / 摄影师',fr:'Shanghai, Chine / PHOTOGRAPHE',ja:'中国・上海 / 写真家'}
    ,'PHOTOGRAPHER / PHOTO JOURNAL': {zh:'摄影师 / 摄影日记',fr:'PHOTOGRAPHE / JOURNAL PHOTO',ja:'写真家 / フォトジャーナル'}
    ,"I'm Jiaqi Li, a photographer based in Shanghai.": {zh:'我叫 Jiaqi Li，是一名常驻上海的摄影师。',fr:'Je suis Jiaqi Li, photographe basé à Shanghai.',ja:'上海を拠点に活動する写真家、Jiaqi Li です。'}
    ,"I'm Jiaqi Li, a photographer based in Shanghai. My work focuses on black-and-white street photography, urban life, and light and shadow. I photograph with a Leica M6, a Leica M9, and a Hasselblad 503CX. Working primarily in Shanghai and surrounding cities, I create images defined by strong contrast, geometric composition, and a quiet attention to human moments. Through a minimalist visual language, I explore the relationship between people, architecture, and atmosphere.\n\nAlongside my photographic practice, I'm building a platform to share ongoing projects, photobooks, and curated series. My work is driven by consistency, observation, and storytelling — creating images that are both visually striking and emotionally grounded.": {zh:'我叫 Jiaqi Li，是一名常驻上海的摄影师。我的创作聚焦于黑白街头摄影、城市生活、光线与阴影。我使用 Leica M6、Leica M9 与 Hasselblad 503CX 进行创作，主要活动于上海及周边城市。强烈的对比、几何构图，以及对人间片刻的静默观察，构成了我影像的特点。我以极简的视觉语言，探索人与建筑、氛围之间的关系。\n\n在摄影创作之外，我也在搭建一个分享持续项目、摄影书和精选系列的平台。我的创作以持续观察、专注和叙事为核心，尝试让影像兼具视觉张力与情感温度。',fr:'Je suis Jiaqi Li, photographe basé à Shanghai. Mon travail explore la photographie de rue en noir et blanc, la vie urbaine, la lumière et l’ombre. Je photographie avec un Leica M6, un Leica M9 et un Hasselblad 503CX, principalement à Shanghai et dans les villes voisines. Les contrastes marqués, les compositions géométriques et une attention discrète aux instants humains caractérisent mes images. À travers un langage visuel minimaliste, j’explore les liens entre les personnes, l’architecture et l’atmosphère.\n\nEn parallèle de ma pratique photographique, je développe une plateforme dédiée au partage de projets en cours, de livres photo et de séries sélectionnées. Mon travail repose sur la régularité, l’observation et la narration, afin de créer des images à la fois visuellement fortes et profondément sensibles.',ja:'上海を拠点に活動する写真家、Jiaqi Li です。モノクロのストリートフォト、都市の日常、そして光と影をテーマに制作しています。Leica M6、Leica M9、Hasselblad 503CX を使い、主に上海とその周辺都市を歩きながら、強いコントラストと幾何学的な構図、そして人々の静かな瞬間を切り取っています。ミニマルな視覚表現を通して、人と建築、場の空気感との関係を探求しています。\n\n写真制作と並行して、進行中のプロジェクトや写真集、セレクトシリーズを共有する場も作っています。継続的な観察と物語性を大切にしながら、視覚的な強さと感情の余韻をあわせ持つ写真を目指しています。'}
  };
  let language = 'en';
  const sourceTexts = new WeakMap();
  const sourceAttributes = new WeakMap();
  try {
    const stored = localStorage.getItem(storageKey);
    if (['en','zh','fr','ja'].includes(stored)) language = stored;
  } catch (error) {
    console.warn('Language preference could not be read:',error);
  }
  function t(value) {
    if (language === 'en') return value;
    if (translations[value]?.[language]) return translations[value][language];
    if (String(value).startsWith('View photograph: ')) return `${t('View photograph')}: ${String(value).slice('View photograph: '.length)}`;
    if (String(value).startsWith('Photographs (')) return `${translations['Photographs ('][language]}${String(value).slice('Photographs ('.length)}`;
    if (String(value).startsWith('View photographs from ')) {
      const place = String(value).slice('View photographs from '.length);
      if (language === 'zh') return `查看拍摄于 ${place}`;
      if (language === 'ja') return `${place}で撮影された写真を見る`;
      return `Voir les photos prises à ${place}`;
    }
    return value;
  }
  function countPhotos(count) {
    const total = Number(count);
    if (language === 'zh') return `${total} 张照片`;
    if (language === 'ja') return `${total} 枚の写真`;
    if (language === 'fr') return `${total} photo${total === 1 ? '' : 's'}`;
    return `${total} photograph${total === 1 ? '' : 's'}`;
  }
  function countRatings(count) {
    const total=Number(count);
    if (language==='zh') return `${total} 份评分`;
    if (language==='ja') return `${total} 件の評価`;
    if (language==='fr') return `${total} note${total===1?'':'s'}`;
    return `${total} rating${total===1?'':'s'}`;
  }
  function locationLabel(location,count) {
    if (language === 'zh') return `查看 ${location} 的 ${countPhotos(count)}`;
    if (language === 'ja') return `${location}の写真（${countPhotos(count)}）を見る`;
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
      if (!parent || parent.closest('.photo-card,.photo-caption,.photo-meta,.tags,.tag-option,.detail-info h2,.detail-info>p:not(.source-label),.admin-item h3,.admin-location,.map-marker,.map-place-name,.location-filter-value,.guestbook-entry')) continue;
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
    if (!['en','zh','fr','ja'].includes(next) || next === language) return;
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