import { h } from "../../../jsx";

export default () => (
  <html>
    <head>
      <script>{`
      // redirect to /lab by default
      (function () {
        window.location.href = window.location.href.replace(
          /(\\/|\\/index.html)?(\\?.*)$/,
          '/../../lab/index.html$2'
        );
      }.call(this));
    `}</script>
    </head>
    <body>
    </body>
  </html>
);
