const { app, BrowserWindow } = require("electron");
const { spawn } = require("child_process");
const path = require("path");

let servidor;
let ventana;

app.commandLine.appendSwitch(
    "enable-speech-dispatcher"
);

app.whenReady().then(() => {

    servidor = spawn(
        "node",
        ["server.js"],
        {
            cwd: __dirname,
            shell: true
        }
    );

    ventana = new BrowserWindow({

        width: 1400,
        height: 900,

        autoHideMenuBar: true,

        webPreferences: {

            nodeIntegration: false,

            contextIsolation: true,

            webSecurity: false

        }

    });

    ventana.loadURL(
        "http://localhost:3000"
    );

});

app.on("window-all-closed", () => {

    if (servidor) {

        servidor.kill();

    }

    app.quit();

});