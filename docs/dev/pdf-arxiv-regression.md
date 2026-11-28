# arXiv PDF 回帰検査

リポジトリ指定の Node.js と pnpm を使い、`pnpm install --frozen-lockfile` を実行する。
固定した 1,069 本の arXiv ID とバージョンは `bench/pdf/arxiv/corpus.json` にある。
初回は arXiv のプログラム取得用ホストから順にダウンロードし、
`bench/.cache/arxiv/` に PDF と SHA-256 を保存する。
`--fetch-only` で取得だけを済ませ、後から `--offline` で検査できる。
全件の初回取得は、1 リクエスト 1 秒以上の間隔のため約 18 分以上かかる。

```sh
pnpm bench:pdf:arxiv --fetch-only
pnpm bench:pdf:arxiv --offline --write-baseline bench/results/arxiv/baseline.json
pnpm bench:pdf:arxiv --offline --baseline bench/results/arxiv/baseline.json --fail-on-regression
```

既定では論文ごとに先頭 12 ページを検査する。`--ids` または `--categories` で絞り込み、
`--limit` で論文数、`--max-pages` で上限を指定できる。1 本を選んだときは `--page` で
特定のページを検査できる。結果には、変更の有無を含む Sakutto と検査ツールの Git 情報、
対象 PDF のハッシュ、実行環境や検査パラメータが記録される。

全件の出力先は `bench/results/arxiv/`。`index.html` はブラウザで直接開ける。
検査ルール v2 は、原文行の左端または右端が描画の覆いから 0.5 pt を超えてはみ出すと、その行を 1 件と数える。旧ルールが数えていた行端の余白不足は集計から外れる。
`result.json` は今回の結果、`comparison.json` は比較条件とページごとの差分。
途中終了時は `*.partial.ndjson` に完了した論文ごとの結果が残る。
`--out-dir` と `--cache-dir` で保存先を指定できる。指定先のファイルは Git に含めない。

比較元の既定値は、出力先の `last-success.json`。明示したベースラインは自動で上書きされない。
検査ルールが異なる結果同士は比較対象外となる。通常実行では今回の成功結果が次回の比較元になり、明示的な比較や `--fail-on-regression` では比較不能をエラーとして扱う。
同一バージョンの PDF かつ同一 SHA-256 の共通ページを比較する。
取得できなかった論文やページ、ハッシュの変わった論文、対象外のページは比較 JSON の対象外一覧に記録する。
終了コードは成功なら `0`、検査や比較条件の失敗なら `1`、`--fail-on-regression` で悪化を検出した場合は `2`。
悪化で終了した結果も、HTML と JSON に保存される。

## 開発中の拡張で手動再現する

1. 検査するブランチで `pnpm build` を実行する。
2. Chrome の `chrome://extensions` でデベロッパー モードを有効にし、展開済み拡張として `.output/chrome-mv3` を読み込む。再ビルド時はこの拡張を再読み込みする。
3. 同じ作業ツリーで `pnpm bench:pdf:arxiv`（PDF が揃っていれば `--offline`）を実行し、同じ Chrome プロファイルで `bench/results/arxiv/index.html` を開く。
4. 対象のページリンクを開き、Sakutto で「この PDF を翻訳」を選ぶ。翻訳リーダーでも対象ページまで移動し、検出された症状と照合する。
5. 目視で問題の箇所が分かりにくい場合は、翻訳リーダーに表示された該当ページ全体のスクリーンショットを、ダッシュボードの該当行（論文 ID・ページ番号・検出内容）と一緒にコーディングエージェントのチャットに貼り付けてください。

   依頼例「ダッシュボードの各指摘がこの画像のどこに対応するか、赤い印と番号で示してください。各番号について、何が問題なのか、画像でもその症状が確認できるかを説明してください。」

## リリース版で同じページを再検査する

```sh
pnpm bench:pdf:arxiv --offline --sakutto-version v1.10.0 --ids 2611.23990v1 --page 8
pnpm bench:pdf:arxiv --sakutto-version v1.10.0 --ids 2611.23990v1 --page 8 --build-extension
pnpm exec playwright install chromium
pnpm bench:pdf:arxiv --offline --sakutto-version v1.10.0 --ids 2611.23990v1 --page 8 --browser-repro
```

`--sakutto-version` は `refs/tags/v1.10.0` のような Git リリースタグを使う。
`1.10.0` と入力した場合も `v1.10.0` を解決する。`package.json` に同じバージョンを書く
開発コミットは、ダッシュボードでリリースタグと区別して表示される。

正式リリースを比較元にして、現在の作業ツリーを全件検査する例。

```sh
pnpm bench:pdf:arxiv --offline --sakutto-version v1.10.1 --out-dir bench/results/arxiv/release-v1.10.1
pnpm bench:pdf:arxiv --offline --baseline bench/results/arxiv/release-v1.10.1/result.json
```

指定タグのワークツリーは `bench/.cache/arxiv/repro/` に作成される。
指定タグの Node・pnpm を実行環境に用意する。Windows で `pnpm` の実行元を特定できない場合は
`SAKUTTO_ARXIV_PNPM` に `pnpm.mjs` または `pnpm.exe` の絶対パスを指定する。
`--offline` で指定タグを検査するには、Git タグと pnpm の依存キャッシュも必要になる。

通常のレイアウト検査と `--browser-repro` はスタブ翻訳を使う。
`--browser-repro` は拡張を一時 Chromium プロファイルに読み込み、対象ページのスクリーンショットを保存する。
`--build-extension` は標準の Chrome 拡張を生成し、出力先を表示する。
標準ビルドでは対象タグと一致する wllama 成果物が必要。
既存成果物があれば `SAKUTTO_ARXIV_WLLAMA_CACHE` に検証済みの `vendor/wllama/dist/` を指定できる。
利用できる成果物がなければ対象タグの手順で Docker を使ってビルドする。
標準ビルドの実機確認後は `--cleanup-repro` に出力された worktree 名を渡して後片付けできる。

```sh
pnpm bench:pdf:arxiv --serve
```

コマンドに表示されたローカル URL を開くと、不具合詳細の「再検査」からタグと実行モードを選べる。
`--out-dir` を指定して検査した場合は、`--serve` にも同じ出力先を指定する。
他のリリースタグを選択肢に出すには、upstream のタグをローカルに取得してサーバーを再起動する。
