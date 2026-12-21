<?php
require __DIR__.'/Models/Account.php';
// MySQL peut démarrer après PHP lors d’un redémarrage simultané.
for ($attempt = 0; $attempt < 30; $attempt++) {
    try {
        $model = new Account();
        break;
    } catch (PDOException $error) {
        if ($attempt === 29) exit(1);
        sleep(2);
    }
}
$model->migrate();
