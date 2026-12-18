package com.oad.quests.capsule

import androidx.core.content.FileProvider

/** Shares backup files. Its own class, because the app already registers androidx's FileProvider. */
class BackupFileProvider : FileProvider()
