'use strict';

const { session, dialog } = require('electron');
const path = require('path');

class DownloadManager {
  constructor(mainWindow, storage) {
    this.mainWindow = mainWindow;
    this.storage = storage;
    this._downloads = [];
    this._setupDownloadHandler();
  }

  _setupDownloadHandler() {
    session.defaultSession.on('will-download', (_event, item) => {
      const fileName = item.getFilename();
      const totalBytes = item.getTotalBytes();

      const downloadRecord = {
        id: Date.now().toString(),
        filename: fileName,
        url: item.getURL(),
        totalBytes,
        receivedBytes: 0,
        state: 'progressing',
        startTime: Date.now(),
        savePath: null,
      };

      this._downloads.push(downloadRecord);
      this.mainWindow?.webContents.send('download-started', downloadRecord);

      item.on('updated', (_event, state) => {
        downloadRecord.receivedBytes = item.getReceivedBytes();
        downloadRecord.state = state;
        downloadRecord.savePath = item.getSavePath();
        this.mainWindow?.webContents.send('download-updated', downloadRecord);
      });

      item.once('done', (_event, state) => {
        downloadRecord.receivedBytes = item.getReceivedBytes();
        downloadRecord.state = state;
        downloadRecord.savePath = item.getSavePath();
        downloadRecord.endTime = Date.now();

        this.storage.addDownload({
          filename: downloadRecord.filename,
          url: downloadRecord.url,
          savePath: downloadRecord.savePath,
          totalBytes: downloadRecord.totalBytes,
          state: downloadRecord.state,
          timestamp: downloadRecord.endTime,
        });

        this.mainWindow?.webContents.send('download-completed', downloadRecord);
      });
    });
  }

  getDownloads() {
    return this.storage.getDownloads();
  }

  clearDownloads() {
    this._downloads = [];
    this.storage.clearDownloads();
  }
}

module.exports = { DownloadManager };
